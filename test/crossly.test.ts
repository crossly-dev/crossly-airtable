import { describe, expect, it } from 'vitest';
import { createClient, CrosslyError, describeError, type FetchLike, loadPlatforms, runPool } from '../frontend/crossly';

type Call = { url: string; init: RequestInit };

function fakeFetch(responses: Array<{ status: number; body?: unknown; headers?: Record<string, string> }>) {
  const calls: Call[] = [];
  const impl: FetchLike = async (url, init) => {
    calls.push({ url, init });
    const r = responses.shift();
    if (!r) throw new Error('no response left');
    return new Response(r.body === undefined ? null : JSON.stringify(r.body), {
      status: r.status,
      headers: r.headers,
    });
  };
  return { impl, calls };
}

const noSleep = async () => undefined;

describe('createClient', () => {
  it('sends the bearer token, JSON body, idempotency key and query', async () => {
    const { impl, calls } = fakeFetch([{ status: 200, body: { ok: true } }]);
    const client = createClient('crossly_pat_x', impl, noSleep);
    await client('/v1/listings', {
      method: 'POST',
      body: { a: 1 },
      idempotencyKey: 'k1',
      query: { limit: 5, empty: '', skip: undefined },
    });
    expect(calls[0].url).toBe('https://crossly.net/api/v1/listings?limit=5');
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer crossly_pat_x');
    expect(headers['Idempotency-Key']).toBe('k1');
    expect(headers['Content-Type']).toBe('application/json');
    expect(calls[0].init.body).toBe('{"a":1}');
  });

  it('waits out a 429 and retries', async () => {
    const waits: number[] = [];
    const { impl, calls } = fakeFetch([
      { status: 429, headers: { 'retry-after': '2' } },
      { status: 200, body: { id: 'x' } },
    ]);
    const client = createClient('t', impl, async (ms) => void waits.push(ms));
    await expect(client('/v1/me')).resolves.toEqual({ id: 'x' });
    expect(calls).toHaveLength(2);
    expect(waits).toEqual([2000]);
  });

  it("throws Crossly's own error code, message and correlation id", async () => {
    const { impl } = fakeFetch([
      { status: 400, body: { error: { code: 'VALIDATION', message: 'price is required' }, correlationId: 'c-123' } },
    ]);
    const error = await createClient('t', impl, noSleep)('/v1/listings').catch((e) => e);
    expect(error).toBeInstanceOf(CrosslyError);
    expect(error).toMatchObject({ status: 400, code: 'VALIDATION', correlationId: 'c-123' });
    expect(describeError(error)).toBe('price is required (ref c-123)');
  });

  it('explains a rejected token', async () => {
    const { impl } = fakeFetch([{ status: 401 }]);
    const error = await createClient('t', impl, noSleep)('/v1/me').catch((e) => e);
    expect(describeError(error)).toMatch(/did not accept the access token/);
  });
});

describe('loadPlatforms', () => {
  it('offers Crossly Shop plus every connected marketplace, by name', async () => {
    const { impl } = fakeFetch([
      { status: 200, body: { data: [{ id: 'ebay', name: 'eBay' }, { id: 'poshmark', name: 'Poshmark' }, { id: 'etsy', name: 'Etsy' }] } },
      { status: 200, body: { data: [{ platform: 'poshmark' }] } },
      { status: 200, body: { data: [{ platform: 'ebay', isActive: true }, { platform: 'etsy', isActive: false }] } },
    ]);
    const p = await loadPlatforms(createClient('t', impl, noSleep));
    expect(p.connected).toEqual([
      { id: 'crossly', name: 'Crossly Shop' },
      { id: 'ebay', name: 'eBay' },
      { id: 'poshmark', name: 'Poshmark' },
    ]);
    expect(p.nameOf('etsy')).toBe('Etsy');
    expect(p.nameOf('unknown')).toBe('unknown');
  });

  it('still offers Crossly Shop when the token cannot read accounts or connections', async () => {
    const { impl } = fakeFetch([{ status: 200, body: { data: [] } }, { status: 403 }, { status: 403 }]);
    const p = await loadPlatforms(createClient('t', impl, noSleep));
    expect(p.connected).toEqual([{ id: 'crossly', name: 'Crossly Shop' }]);
  });
});

describe('runPool', () => {
  it('runs everything, at most `limit` at a time, and keeps going after a failure', async () => {
    let running = 0;
    let peak = 0;
    const results: string[] = [];
    await runPool(
      [1, 2, 3, 4, 5],
      2,
      async (n) => {
        running++;
        peak = Math.max(peak, running);
        await new Promise((r) => setTimeout(r, 5));
        running--;
        if (n === 3) throw new Error('boom');
        return n * 10;
      },
      (n, r) => results.push(r.ok ? `${n}:${r.value}` : `${n}:failed`),
    );
    expect(peak).toBe(2);
    expect(results.sort()).toEqual(['1:10', '2:20', '3:failed', '4:40', '5:50']);
  });
});
