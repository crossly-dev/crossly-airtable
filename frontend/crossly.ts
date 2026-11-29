/**
 * The Crossly API client the extension uses (https://crossly.net/docs). It has no Airtable imports, so the tests
 * can run it against a fake fetch.
 *
 * Every call sends the user's personal access token as a bearer token. A 429 waits for the server's Retry-After
 * and tries again (up to three times). Any other error is thrown as a CrosslyError that carries Crossly's error
 * code, message and correlation id, so the message shown in the base says what actually went wrong.
 */
export const CROSSLY_API_BASE = 'https://crossly.net/api';
export const CROSSLY_APP = 'https://crossly.net';

const MAX_RATE_LIMIT_RETRIES = 3;

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export class CrosslyError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly correlationId?: string,
  ) {
    super(message);
    this.name = 'CrosslyError';
  }
}

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  idempotencyKey?: string;
};

export type CrosslyClient = <T>(path: string, options?: RequestOptions) => Promise<T>;

export function createClient(
  token: string,
  fetchImpl: FetchLike = (url, init) => fetch(url, init),
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): CrosslyClient {
  return async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const url = new URL(`${CROSSLY_API_BASE}${path}`);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
    }
    const headers: Record<string, string> = {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    };
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;

    for (let attempt = 0; ; attempt++) {
      let response: Response;
      try {
        response = await fetchImpl(url.toString(), {
          method: options.method ?? 'GET',
          headers,
          body: options.body === undefined ? undefined : JSON.stringify(options.body),
        });
      } catch (error) {
        throw new CrosslyError(`Could not reach Crossly (${error instanceof Error ? error.message : 'network error'}).`, 0);
      }
      if (response.status === 429 && attempt < MAX_RATE_LIMIT_RETRIES) {
        await sleep(retryAfterMs(response.headers.get('retry-after'), attempt));
        continue;
      }
      const text = await response.text();
      const json = text ? safeJson(text) : undefined;
      if (!response.ok) throw toError(response.status, json);
      return json as T;
    }
  };
}

function retryAfterMs(header: string | null, attempt: number): number {
  const seconds = header ? Number(header) : NaN;
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds, 30) * 1000;
  return 1000 * 2 ** attempt;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined; // an HTML error page from a proxy: the status alone describes it
  }
}

function toError(status: number, json: unknown): CrosslyError {
  const envelope = (json ?? {}) as { error?: unknown; message?: unknown; correlationId?: unknown };
  const err = envelope.error;
  const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : undefined;
  const message =
    typeof err === 'object' && err && 'message' in err
      ? String((err as { message: unknown }).message)
      : typeof err === 'string'
        ? err
        : typeof envelope.message === 'string'
          ? envelope.message
          : defaultMessage(status);
  const correlationId = typeof envelope.correlationId === 'string' ? envelope.correlationId : undefined;
  return new CrosslyError(message, status, code, correlationId);
}

function defaultMessage(status: number): string {
  if (status === 401) return 'Crossly did not accept the access token. Check it under Settings.';
  if (status === 403) return 'This access token is missing a scope this action needs.';
  if (status === 404) return 'Not found in Crossly.';
  return `Crossly answered ${status}.`;
}

/** One line for a cell or a notice: the message, plus the correlation id support needs. */
export function describeError(error: unknown): string {
  if (error instanceof CrosslyError) {
    return error.correlationId ? `${error.message} (ref ${error.correlationId})` : error.message;
  }
  return error instanceof Error ? error.message : String(error);
}

export type Me = { userId?: string; email?: string; displayName?: string; scopes?: string[] };
export type Platform = { id: string; name?: string };
type List<T> = { data: T[] };

export type Platforms = {
  /** The marketplaces this seller can list on: the ones connected in Crossly, plus Crossly's own shop. */
  connected: { id: string; name: string }[];
  /** Any platform id → its display name (the id itself when Crossly does not name it). */
  nameOf: (id: string) => string;
};

export async function loadPlatforms(client: CrosslyClient): Promise<Platforms> {
  const [platforms, accounts, connections] = await Promise.all([
    client<List<Platform>>('/v1/platforms'),
    // Each of these needs its own scope; a token without it still lists on Crossly Shop.
    client<List<{ platform: string }>>('/v1/accounts').catch(() => ({ data: [] })),
    client<List<{ platform: string; isActive?: boolean }>>('/v1/connections').catch(() => ({ data: [] })),
  ]);
  const names = new Map<string, string>(platforms.data.map((p) => [p.id, p.name ?? p.id]));
  names.set('crossly', 'Crossly Shop');
  const nameOf = (id: string) => names.get(id) ?? id;
  const connected = new Set<string>(['crossly']);
  for (const account of accounts.data) connected.add(account.platform);
  for (const connection of connections.data) if (connection.isActive !== false) connected.add(connection.platform);
  return {
    connected: [...connected].map((id) => ({ id, name: nameOf(id) })).sort((a, b) => a.name.localeCompare(b.name)),
    nameOf,
  };
}

/** Run `work` over `items`, at most `limit` at a time, reporting each finished item. */
export async function runPool<T, R>(
  items: T[],
  limit: number,
  work: (item: T) => Promise<R>,
  onDone: (item: T, result: { ok: true; value: R } | { ok: false; error: unknown }) => void,
): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++];
      try {
        onDone(item, { ok: true, value: await work(item) });
      } catch (error) {
        onDone(item, { ok: false, error });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}
