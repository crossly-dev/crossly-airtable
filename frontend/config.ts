/** Where the extension's settings live in globalConfig (shared by everyone on the base; no secrets here). */
import type { Base, Field, Table, View } from '@airtable/blocks/models';
import type { InputKey, OutputKey } from './mapping';

export const KEYS = {
  table: 'tableId',
  view: 'viewId',
  platforms: 'platforms',
  input: (key: InputKey) => ['input', key],
  output: (key: OutputKey) => ['output', key],
};

type ConfigReader = { get(key: string | string[]): unknown };

export type Settings = {
  table: Table | null;
  view: View | null;
  input: (key: InputKey) => Field | null;
  output: (key: OutputKey) => Field | null;
  platforms: string[];
};

export function readSettings(base: Base, config: ConfigReader): Settings {
  const table = base.getTableByIdIfExists(String(config.get(KEYS.table) ?? ''));
  const view = table ? table.getViewByIdIfExists(String(config.get(KEYS.view) ?? '')) : null;
  const field = (path: string[]) => (table ? table.getFieldByIdIfExists(String(config.get(path) ?? '')) : null);
  const platforms = config.get(KEYS.platforms);
  return {
    table,
    view,
    input: (key) => field(KEYS.input(key)),
    output: (key) => field(KEYS.output(key)),
    platforms: Array.isArray(platforms) ? platforms.filter((p): p is string => typeof p === 'string') : [],
  };
}

/** Enough to send: a table and its title field. */
export const isReady = (s: Settings) => Boolean(s.table && s.input('title'));
