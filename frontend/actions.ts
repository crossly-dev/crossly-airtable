/**
 * Send records to Crossly, or sync listings back. Three requests run at a time; each record's result (the ids,
 * status and links, or the error) is written to its output fields in batches of 50 at the end, so a failure on one
 * record never stops the others.
 */
import type { Record as AirtableRecord, Table } from '@airtable/blocks/models';
import { type CrosslyClient, describeError, runPool } from './crossly';
import {
  buildInventoryItem,
  buildListing,
  idOf,
  itemUrl,
  type ListingDetail,
  listingUrl,
  summarizeListing,
  type Writeback,
} from './mapping';
import type { Settings } from './config';
import { cellValues, chunks, hash, readerFor } from './records';

export type Mode = 'list' | 'inventory';
export type Progress = { done: number; total: number; failed: number };
export type Outcome = Progress & { skipped: number; errors: string[] };

const CONCURRENCY = 3;

type CreateListingResponse = {
  listing?: { id?: string };
  existing?: boolean;
  jobs?: { platform?: string }[];
  skipped?: unknown[];
  warnings?: unknown[];
};

/** Whether this record was already sent in this mode (its id field is filled in). */
export function alreadySent(record: AirtableRecord, settings: Settings, mode: Mode): boolean {
  const field = settings.output(mode === 'list' ? 'listingId' : 'itemId');
  return Boolean(field && record.getCellValueAsString(field).trim());
}

export async function sendRecords(args: {
  client: CrosslyClient;
  baseId: string;
  table: Table;
  settings: Settings;
  records: AirtableRecord[];
  mode: Mode;
  platforms: string[];
  nameOf: (id: string) => string;
  onProgress: (p: Progress) => void;
}): Promise<Outcome> {
  const { client, baseId, settings, mode, platforms, nameOf } = args;
  const targets = args.records.filter((r) => !alreadySent(r, settings, mode));
  const skipped = args.records.length - targets.length;

  return run(args.table, settings, targets, skipped, args.onProgress, async (record) => {
    const read = readerFor(record, settings.input);
    if (mode === 'list') {
      const built = buildListing(read, platforms, `airtable:${baseId}:${record.id}`);
      if (!built.ok) throw new Error(built.problem);
      const res = await client<CreateListingResponse>('/v1/listings', {
        method: 'POST',
        body: built.body,
        idempotencyKey: `airtable-${baseId}-${record.id}-list-${hash(built.body)}`,
      });
      const id = idOf(res, 'listing');
      if (!id) throw new Error('Crossly did not return a listing id.');
      const queued = (res.jobs ?? []).map((j) => (j.platform ? nameOf(j.platform) : '')).filter(Boolean);
      const notes = [...built.warnings, ...asText(res.skipped, 'Skipped'), ...asText(res.warnings, 'Note')];
      return {
        listingId: id,
        status: res.existing ? 'Already listed' : queued.length ? `Publishing to ${queued.join(', ')}` : 'Created',
        links: `Crossly: ${listingUrl(id)}`,
        error: notes.length ? notes.join('\n') : null,
      };
    }
    const built = buildInventoryItem(read);
    if (!built.ok) throw new Error(built.problem);
    const res = await client<unknown>('/v1/inventory', {
      method: 'POST',
      body: built.body,
      idempotencyKey: `airtable-${baseId}-${record.id}-item-${hash(built.body)}`,
    });
    const id = idOf(res);
    if (!id) throw new Error('Crossly did not return an item id.');
    return {
      itemId: id,
      status: 'In inventory',
      links: `Crossly: ${itemUrl(id)}`,
      error: built.warnings.length ? built.warnings.join('\n') : null,
    };
  });
}

export async function syncRecords(args: {
  client: CrosslyClient;
  table: Table;
  settings: Settings;
  records: AirtableRecord[];
  nameOf: (id: string) => string;
  onProgress: (p: Progress) => void;
}): Promise<Outcome> {
  const idField = args.settings.output('listingId');
  if (!idField) throw new Error('Map a "Crossly listing ID" field in Settings to sync.');
  const targets = args.records.filter((r) => r.getCellValueAsString(idField).trim());
  return run(args.table, args.settings, targets, args.records.length - targets.length, args.onProgress, async (record) => {
    const id = record.getCellValueAsString(idField).trim();
    const listing = await args.client<ListingDetail>(`/v1/listings/${encodeURIComponent(id)}`);
    return summarizeListing(listing, args.nameOf);
  });
}

async function run(
  table: Table,
  settings: Settings,
  targets: AirtableRecord[],
  skipped: number,
  onProgress: (p: Progress) => void,
  work: (record: AirtableRecord) => Promise<Writeback>,
): Promise<Outcome> {
  const progress: Progress = { done: 0, total: targets.length, failed: 0 };
  const errors: string[] = [];
  const updates: { id: string; fields: { [fieldId: string]: string | null } }[] = [];
  onProgress({ ...progress });

  await runPool(targets, CONCURRENCY, work, (record, result) => {
    progress.done++;
    let writeback: Writeback;
    if (result.ok) {
      writeback = result.value;
    } else {
      progress.failed++;
      const message = describeError(result.error);
      if (errors.length < 5) errors.push(`${record.name || record.id}: ${message}`);
      writeback = { error: message };
    }
    const fields = cellValues(settings.output, writeback);
    if (Object.keys(fields).length) updates.push({ id: record.id, fields });
    onProgress({ ...progress });
  });

  if (updates.length && table.hasPermissionToUpdateRecords(updates)) {
    for (const batch of chunks(updates)) await table.updateRecordsAsync(batch);
  } else if (updates.length) {
    errors.unshift('You do not have permission to edit this table, so results were not written to it.');
  }
  return { ...progress, skipped, errors };
}

function asText(list: unknown[] | undefined, label: string): string[] {
  return (list ?? []).map((entry) => {
    if (typeof entry === 'string') return `${label}: ${entry}`;
    const e = (entry ?? {}) as { platform?: unknown; reason?: unknown; message?: unknown };
    const what = [e.platform, e.reason ?? e.message].filter((v) => typeof v === 'string').join(' — ');
    return `${label}: ${what || JSON.stringify(entry)}`;
  });
}
