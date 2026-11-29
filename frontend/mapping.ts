/**
 * Turning an Airtable record into a Crossly request, and a Crossly listing back into cell values.
 *
 * Nothing here imports Airtable: the UI hands in a reader that returns a mapped field's raw cell value and its
 * text form, so every rule below is unit-tested without a base.
 */
import { CROSSLY_APP } from './crossly';

/** The record fields a seller can map, in the order the settings screen shows them. */
export const INPUT_FIELDS = [
  { key: 'title', label: 'Title', required: true },
  { key: 'description', label: 'Description' },
  { key: 'price', label: 'Price' },
  { key: 'quantity', label: 'Quantity' },
  { key: 'sku', label: 'SKU' },
  { key: 'brand', label: 'Brand' },
  { key: 'condition', label: 'Condition' },
  { key: 'size', label: 'Size' },
  { key: 'color', label: 'Color' },
  { key: 'images', label: 'Photos' },
  { key: 'tags', label: 'Tags' },
  { key: 'cost', label: 'Cost' },
  { key: 'notes', label: 'Notes' },
] as const;

/** The fields the extension writes back. All optional: without one, that value is not written. */
export const OUTPUT_FIELDS = [
  { key: 'listingId', label: 'Crossly listing ID', hint: 'Written when a record is listed. Sync reads it.' },
  { key: 'itemId', label: 'Crossly item ID', hint: 'Written when a record is added to inventory.' },
  { key: 'status', label: 'Status', hint: 'Draft, active, sold… per the last send or sync.' },
  { key: 'liveOn', label: 'Live on', hint: 'The marketplaces the listing is live on.' },
  { key: 'links', label: 'Links', hint: 'The Crossly page and each marketplace listing.' },
  { key: 'error', label: 'Last error', hint: 'Why the last send or sync failed. Cleared on success.' },
] as const;

export type InputKey = (typeof INPUT_FIELDS)[number]['key'];
export type OutputKey = (typeof OUTPUT_FIELDS)[number]['key'];

export type Cell = { raw: unknown; text: string };
/** Returns the mapped field's cell, or undefined when that input is not mapped. */
export type CellReader = (key: InputKey) => Cell | undefined;

export const CONDITIONS = ['new', 'like_new', 'good', 'fair', 'poor', 'refurbished'] as const;
export type Condition = (typeof CONDITIONS)[number];

const CONDITION_WORDS: Record<string, Condition> = {
  new: 'new',
  brand_new: 'new',
  nwt: 'new',
  new_with_tags: 'new',
  new_with_box: 'new',
  nib: 'new',
  like_new: 'like_new',
  nwot: 'like_new',
  new_without_tags: 'like_new',
  excellent: 'like_new',
  euc: 'like_new',
  mint: 'like_new',
  good: 'good',
  used: 'good',
  very_good: 'good',
  pre_owned: 'good',
  guc: 'good',
  fair: 'fair',
  acceptable: 'fair',
  poor: 'poor',
  for_parts: 'poor',
  damaged: 'poor',
  refurbished: 'refurbished',
  refurb: 'refurbished',
  renewed: 'refurbished',
};

/** "New with tags", "NWT", "Like New", "used" → Crossly's condition. Unknown words → undefined. */
export function normalizeCondition(text: string): Condition | undefined {
  const key = text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  return key ? CONDITION_WORDS[key] : undefined;
}

/** A number from a number/currency/percent cell, or from text like "$1,299.00". */
export function readNumber(cell: Cell | undefined): number | undefined {
  if (!cell) return undefined;
  if (typeof cell.raw === 'number') return Number.isFinite(cell.raw) ? cell.raw : undefined;
  const cleaned = cell.text.replace(/[^0-9.\-]/g, '');
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : undefined;
}

/** Text, trimmed; empty → undefined. */
export function readText(cell: Cell | undefined): string | undefined {
  const text = cell?.text.trim();
  return text ? text : undefined;
}

/**
 * Photo URLs from an attachment field (each attachment's url, in order) or from a text/URL field holding one or
 * more links separated by spaces, commas or new lines. Only http(s) links are kept.
 */
export function readImages(cell: Cell | undefined): string[] {
  if (!cell) return [];
  if (Array.isArray(cell.raw)) {
    const urls = cell.raw
      .map((a) => (a && typeof a === 'object' && 'url' in a ? String((a as { url: unknown }).url) : ''))
      .filter((u) => /^https?:\/\//i.test(u));
    if (urls.length) return urls;
  }
  return cell.text.split(/[\s,]+/).filter((u) => /^https?:\/\//i.test(u));
}

/** A list from a multiple select / multiple collaborators / linked records / lookup, or comma-separated text. */
export function readList(cell: Cell | undefined): string[] {
  if (!cell) return [];
  if (Array.isArray(cell.raw)) {
    const names = cell.raw
      .map((v) => {
        if (typeof v === 'string') return v;
        if (v && typeof v === 'object') {
          const o = v as { name?: unknown; value?: unknown };
          if (typeof o.name === 'string') return o.name;
          if (typeof o.value === 'string') return o.value;
        }
        return '';
      })
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length) return names;
  }
  return cell.text
    .split(/[,\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export type Built<T> = { ok: true; body: T; warnings: string[] } | { ok: false; problem: string };

function compact<T extends Record<string, unknown>>(o: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(v) && v.length === 0) continue;
    out[k] = v;
  }
  return out as T;
}

function conditionOf(read: CellReader, warnings: string[]): Condition | undefined {
  const text = readText(read('condition'));
  if (!text) return undefined;
  const condition = normalizeCondition(text);
  if (!condition) warnings.push(`Condition "${text}" is not one Crossly knows (${CONDITIONS.join(', ')}); left out.`);
  return condition;
}

function quantityOf(read: CellReader): number | undefined {
  const n = readNumber(read('quantity'));
  return n === undefined ? undefined : Math.max(0, Math.round(n));
}

/** POST /v1/inventory: the record as an inventory item (nothing is published). */
export function buildInventoryItem(read: CellReader): Built<Record<string, unknown>> {
  const title = readText(read('title'));
  if (!title) return { ok: false, problem: 'The title is empty.' };
  const warnings: string[] = [];
  const cost = readNumber(read('cost'));
  return {
    ok: true,
    warnings,
    body: compact({
      defaultTitle: title,
      sku: readText(read('sku')),
      quantity: quantityOf(read),
      condition: conditionOf(read, warnings),
      brand: readText(read('brand')),
      size: readText(read('size')),
      color: readList(read('color')),
      tags: readList(read('tags')),
      images: readImages(read('images')),
      costBasisCents: cost === undefined ? undefined : Math.round(cost * 100),
      notes: readText(read('notes')),
    }),
  };
}

/** POST /v1/listings: the record listed on `platforms`. `referenceId` makes a repeat send return the same listing. */
export function buildListing(
  read: CellReader,
  platforms: string[],
  referenceId: string,
): Built<Record<string, unknown>> {
  const title = readText(read('title'));
  if (!title) return { ok: false, problem: 'The title is empty.' };
  if (!platforms.length) return { ok: false, problem: 'Pick at least one marketplace.' };
  const price = readNumber(read('price'));
  if (price === undefined || price <= 0) return { ok: false, problem: 'The price is empty or not more than 0.' };
  const warnings: string[] = [];
  const quantity = quantityOf(read);
  return {
    ok: true,
    warnings,
    body: compact({
      platforms,
      clientReferenceId: referenceId,
      createInventoryItem: true,
      inventoryItemQuantity: quantity,
      condition: conditionOf(read, warnings),
      brand: readText(read('brand')),
      data: compact({
        title,
        description: readText(read('description')),
        price,
        size: readText(read('size')),
        images: readImages(read('images')),
        tags: readList(read('tags')),
      }),
    }),
  };
}

export type ListingDetail = {
  id: string;
  status?: string | null;
  soldAt?: string | null;
  platformListings?: {
    platform: string;
    status?: string | null;
    platformListingUrl?: string | null;
    errorMessage?: string | null;
  }[];
};

export type Writeback = Partial<Record<OutputKey, string | null>>;

const LIVE = new Set(['active', 'live', 'listed', 'published']);

/** What a sync writes for one listing. `names` turns platform ids into display names. */
export function summarizeListing(listing: ListingDetail, names: (id: string) => string): Writeback {
  const rows = listing.platformListings ?? [];
  const live = rows.filter((r) => LIVE.has(String(r.status ?? '').toLowerCase()));
  const failed = rows.filter((r) => r.errorMessage);
  const links = [
    `Crossly: ${listingUrl(listing.id)}`,
    ...rows.filter((r) => r.platformListingUrl).map((r) => `${names(r.platform)}: ${r.platformListingUrl}`),
  ];
  return {
    listingId: listing.id,
    status: listing.status ?? null,
    liveOn: live.map((r) => names(r.platform)).join(', ') || null,
    links: links.join('\n'),
    error: failed.length ? failed.map((r) => `${names(r.platform)}: ${r.errorMessage}`).join('\n') : null,
  };
}

export const listingUrl = (id: string) => `${CROSSLY_APP}/listings/${encodeURIComponent(id)}`;
export const itemUrl = (id: string) => `${CROSSLY_APP}/inventory/${encodeURIComponent(id)}`;

/** The id in a create response, wherever this version of the API put it. */
export function idOf(response: unknown, key?: 'listing'): string | undefined {
  const r = (response ?? {}) as Record<string, unknown>;
  const candidates = [key ? r[key] : undefined, r.data, r];
  for (const c of candidates) {
    if (c && typeof c === 'object' && typeof (c as { id?: unknown }).id === 'string') return (c as { id: string }).id;
  }
  return undefined;
}
