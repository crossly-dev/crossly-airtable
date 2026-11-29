/**
 * The bridge between Airtable's models and the pure mapping: read a record's mapped cells, and turn a writeback
 * into cell values the output fields accept.
 */
import { FieldType } from '@airtable/blocks/models';
import type { Field, Record as AirtableRecord } from '@airtable/blocks/models';
import type { CellReader, InputKey, OutputKey, Writeback } from './mapping';

/** Output fields must hold text: the values are ids, statuses, names and links. */
export const OUTPUT_FIELD_TYPES = [FieldType.SINGLE_LINE_TEXT, FieldType.MULTILINE_TEXT, FieldType.URL];

export function readerFor(record: AirtableRecord, fieldFor: (key: InputKey) => Field | null): CellReader {
  return (key) => {
    const field = fieldFor(key);
    if (!field) return undefined;
    return { raw: record.getCellValue(field), text: record.getCellValueAsString(field) };
  };
}

/** One record's update: each written value fitted to its field (one line, or the first link for a URL field). */
export function cellValues(
  fieldFor: (key: OutputKey) => Field | null,
  writeback: Writeback,
): { [fieldId: string]: string | null } {
  const fields: { [fieldId: string]: string | null } = {};
  for (const [key, value] of Object.entries(writeback) as [OutputKey, string | null | undefined][]) {
    if (value === undefined) continue;
    const field = fieldFor(key);
    if (!field) continue;
    fields[field.id] = fit(field.type, value);
  }
  return fields;
}

export function fit(type: FieldType, value: string | null): string | null {
  if (value === null || value === '') return null;
  if (type === FieldType.URL) return value.match(/https?:\/\/\S+/)?.[0] ?? null;
  if (type === FieldType.SINGLE_LINE_TEXT) return value.split('\n').join(' · ');
  return value;
}

/** Airtable allows 50 records per update call. */
export function chunks<T>(items: T[], size = 50): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** A short stable hash, so a changed record gets a new Idempotency-Key and an unchanged retry reuses its key. */
export function hash(value: unknown): string {
  const text = JSON.stringify(value);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
