import { describe, expect, it } from 'vitest';
import { createApp, type Env } from './index';
import { SyncRoom } from './sync';
import { webhookSignature } from './whoop';

class MemKV {
  m = new Map<string, string>();
  async get(k: string) { return this.m.get(k) ?? null; }
  async put(k: string, v: string) { this.m.set(k, v); }
  async delete(k: string) { this.m.delete(k); }
  async list({ prefix }: { prefix: string }) {
    return { keys: [...this.m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) };
  }
}

function fakeSyncNamespace() {
  const rooms = new Map<string, SyncRoom>();
  const mem = () => {
    const m = new Map<string, unknown>();
    return {
      get: async (k: string) => m.get(k),
      put: async (e: Record<string, unknown>) => void Object.entries(e).forEach(([k, v]) => m.set(k, v)),
      list: async ({ prefix, start, limit }: { prefix: string; start?: string; limit?: number }) =>
        new Map([...m.keys()].filter((k) => k.startsWith(prefix) && (!start || k >= start)).sort().slice(0, limit).map((k) => [k, m.get(k)])),
    };
  };
  return {
    idFromName: (n: string) => n,
    get: (id: string) => {
      if (!rooms.has(id)) rooms.set(id, new SyncRoom({ storage: mem() as never }));
      return rooms.get(id)!;
    },
  } as unknown as DurableObjectNamespace;
}

function setup() {
  const kv = new MemKV();
  const calls: string[] = [];
  const fakeFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push(url);
    if (url.endsWith('/oauth/oauth2/token')) {
      const body = new URLSearchParams(String(init?.body));
      const n = body.get('grant_type') === 'refresh_token' ? 'B' : 'A';
      return Response.json({ access_token: `access-${n}`, refresh_token: `refresh-${n}`, expires_in: 3600 });
    }
    return Response.json({ records: [], auth: (init?.headers as Record<string, string>).Authorization });
  }) as typeof fetch;
  const env: Env = {
    LYFE_KV: kv as unknown as KVNamespace,
    WHOOP_CLIENT_ID: 'cid',
    WHOOP_CLIENT_SECRET: 'secret',
    WHOOP_REDIRECT_URI: 'https://api.test/auth/whoop/callback',
    APP_ORIGIN: 'https://app.test',
    SYNC: fakeSyncNamespace(),
  };
  return { app: createApp(fakeFetch), env, kv, calls };
}

const PAIR = 'pair-id-0123456789abcdef';
const claim = (s: ReturnType<typeof setup>, pair = PAIR) =>
  s.app.request('/auth/whoop/claim', { method: 'POST', body: JSON.stringify({ pair }), headers: { 'Content-Type': 'application/json' } }, s.env);

async function signIn(s: ReturnType<typeof setup>) {
  const start = await s.app.request(`/auth/whoop/start?pair=${PAIR}`, {}, s.env);
  const state = new URL(start.headers.get('Location')!).searchParams.get('state')!;
  expect((await claim(s)).status).toBe(202); // not finished yet
  const cb = await s.app.request(`/auth/whoop/callback?code=c&state=${state}`, {}, s.env);
  expect(cb.status).toBe(200);
  const { session } = (await (await claim(s)).json()) as { session: string };
  expect((await claim(s)).status).toBe(202); // claimable only once
  return session;
}

describe('api', () => {
  it('reports setup without revealing the secret, trimming pasted whitespace', async () => {
    const s = setup();
    s.env.WHOOP_CLIENT_ID = '  abcdef12-3456  \n';
    const body = (await (await s.app.request('/health', {}, s.env)).json()) as Record<string, string>;
    expect(body.whoopClientId).toBe('abcdef12… (13 chars)');
    expect(body.whoopClientSecret).toBe('set');
    expect(JSON.stringify(body)).not.toContain('secret');
    const start = await s.app.request('/auth/whoop/start?pair=pair-id-0123456789abcdef', {}, s.env);
    expect(new URL(start.headers.get('Location')!).searchParams.get('client_id')).toBe('abcdef12-3456');
  });

  it('requires a pair id to start', async () => {
    const s = setup();
    expect((await s.app.request('/auth/whoop/start', {}, s.env)).status).toBe(400);
  });

  it('rejects a callback with an unknown state', async () => {
    const s = setup();
    const r = await s.app.request('/auth/whoop/callback?code=c&state=nope1234', {}, s.env);
    expect(r.status).toBe(400);
  });

  it('signs in, then proxies allowed calls only with the session token', async () => {
    const s = setup();
    const session = await signIn(s);
    expect(JSON.parse((await s.kv.get('whoop:tokens'))!).accessToken).toBe('access-A');
    expect([...s.kv.m.entries()].some(([k, v]) => k.includes(session) || v.includes(session))).toBe(false); // only the hash is kept

    expect((await s.app.request('/whoop/v2/recovery', {}, s.env)).status).toBe(401);
    const ok = await s.app.request('/whoop/v2/recovery?limit=7', { headers: { Authorization: `Bearer ${session}` } }, s.env);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ auth: 'Bearer access-A' });
    expect(s.calls.at(-1)).toBe('https://api.prod.whoop.com/developer/v2/recovery?limit=7');

    const blocked = await s.app.request('/whoop/v2/user/access', { headers: { Authorization: `Bearer ${session}` } }, s.env);
    expect(blocked.status).toBe(404);
  });

  it('refreshes an expired access token and stores the new pair', async () => {
    const s = setup();
    const session = await signIn(s);
    const t = JSON.parse((await s.kv.get('whoop:tokens'))!);
    await s.kv.put('whoop:tokens', JSON.stringify({ ...t, expiresAt: 0 }));
    const r = await s.app.request('/whoop/v2/cycle', { headers: { Authorization: `Bearer ${session}` } }, s.env);
    expect(await r.json()).toMatchObject({ auth: 'Bearer access-B' });
    expect(JSON.parse((await s.kv.get('whoop:tokens'))!).refreshToken).toBe('refresh-B');
  });

  it('queues signed webhooks and drains them once', async () => {
    const s = setup();
    const session = await signIn(s);
    const body = JSON.stringify({ user_id: 1, id: 'abc', type: 'sleep.updated', trace_id: 't1' });
    const ts = String(Date.now());
    const sig = await webhookSignature('secret', ts, body);
    const bad = await s.app.request('/webhooks/whoop', { method: 'POST', body, headers: { 'X-WHOOP-Signature': 'x', 'X-WHOOP-Signature-Timestamp': ts } }, s.env);
    expect(bad.status).toBe(401);
    const good = await s.app.request('/webhooks/whoop', { method: 'POST', body, headers: { 'X-WHOOP-Signature': sig, 'X-WHOOP-Signature-Timestamp': ts } }, s.env);
    expect(good.status).toBe(204);
    const auth = { method: 'POST', headers: { Authorization: `Bearer ${session}` } };
    expect(await (await s.app.request('/whoop-events/drain', auth, s.env)).json()).toEqual({ events: [{ type: 'sleep.updated', id: 'abc' }] });
    expect(await (await s.app.request('/whoop-events/drain', auth, s.env)).json()).toEqual({ events: [] });
  });
});

describe('sync route', () => {
  it('routes to a group and keeps groups apart', async () => {
    const s = setup();
    const token = 't'.repeat(43);
    const rec = { key: 'c:a', collection: 'c', id: 'a', updatedAt: 1, iv: 'iv', ct: 'ct' };
    const push = await s.app.request(
      '/sync/group-aaaaaaaaaaaaaaaaaaaaaa/push',
      { method: 'POST', body: JSON.stringify({ records: [rec] }), headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } },
      s.env,
    );
    expect(push.status).toBe(200);
    const pull = await s.app.request('/sync/group-aaaaaaaaaaaaaaaaaaaaaa/pull?since=0', { headers: { Authorization: `Bearer ${token}` } }, s.env);
    expect(((await pull.json()) as { records: unknown[] }).records).toHaveLength(1);
    const other = await s.app.request('/sync/group-bbbbbbbbbbbbbbbbbbbbbb/pull?since=0', { headers: { Authorization: `Bearer ${token}` } }, s.env);
    expect(((await other.json()) as { records: unknown[] }).records).toHaveLength(0);
    expect((await s.app.request('/sync/bad/pull', {}, s.env)).status).toBe(400);
  });
});
