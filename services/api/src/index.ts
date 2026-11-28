// Lyfe backend: a tiny Cloudflare Worker that
//  1. runs the WHOOP OAuth sign-in (it holds the client secret),
//  2. proxies read-only WHOOP API calls for the app, refreshing tokens as needed,
//  3. receives WHOOP webhooks and queues "something changed" events for the app,
//  4. relays end-to-end encrypted sync between your devices (ciphertext only).
// It stores WHOOP tokens and event ids only, never your health records.

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import {
  WHOOP_API_BASE,
  authorizeUrl,
  exchangeCode,
  isAllowedPath,
  newState,
  refreshTokens,
  verifyWebhook,
  type Tokens,
} from './whoop';
import { lookupBarcode, searchFoods } from './food';

export interface Env {
  LYFE_KV: KVNamespace;
  WHOOP_CLIENT_ID: string;
  WHOOP_CLIENT_SECRET: string;
  WHOOP_REDIRECT_URI: string;
  APP_ORIGIN: string;
  SYNC: DurableObjectNamespace;
}

const K = {
  state: (s: string) => `oauth-state:${s}`,
  tokens: 'whoop:tokens',
  session: (hash: string) => `session:${hash}`,
  event: (id: string) => `event:${id}`,
  pair: (id: string) => `pair:${id}`,
};

const page = (title: string, body: string) =>
  `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>` +
  `<body style="font-family:system-ui,sans-serif;background:#14161c;color:#eceae4;display:grid;place-items:center;min-height:90vh;text-align:center;padding:24px">` +
  `<div><h1 style="font-size:22px">${title}</h1><p style="color:#9a9ead">${body}</p></div></body>`;

async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomToken(): string {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function createApp(fetchFn: typeof fetch = (...a) => fetch(...a)) {
  const app = new Hono<{ Bindings: Env }>();

  app.use('*', async (c, next) => cors({ origin: c.env.APP_ORIGIN, allowHeaders: ['Authorization', 'Content-Type'] })(c, next));

  // Trim stray whitespace from pasted secrets before anything uses them.
  app.use('*', async (c, next) => {
    c.env.WHOOP_CLIENT_ID = (c.env.WHOOP_CLIENT_ID ?? '').trim();
    c.env.WHOOP_CLIENT_SECRET = (c.env.WHOOP_CLIENT_SECRET ?? '').trim();
    await next();
  });

  // Setup check. The client ID is public (it appears in the sign-in URL); the secret is only reported as set or not.
  app.get('/health', (c) =>
    c.json({
      ok: true,
      whoopClientId: c.env.WHOOP_CLIENT_ID ? `${c.env.WHOOP_CLIENT_ID.slice(0, 8)}… (${c.env.WHOOP_CLIENT_ID.length} chars)` : 'missing',
      whoopClientSecret: c.env.WHOOP_CLIENT_SECRET ? 'set' : 'missing',
      redirectUri: c.env.WHOOP_REDIRECT_URI,
    }),
  );

  // 1. Start WHOOP sign-in. The app passes a random `pair` id and later claims the
  // session with it. This works even when the sign-in finishes in a different
  // browser context (an iPhone home-screen app hands OAuth off to Safari).
  app.get('/auth/whoop/start', async (c) => {
    const pair = c.req.query('pair') ?? '';
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(pair)) return c.text('Missing or invalid pair id.', 400);
    const state = newState();
    await c.env.LYFE_KV.put(K.state(state), pair, { expirationTtl: 600 });
    return c.redirect(authorizeUrl(c.env.WHOOP_CLIENT_ID, c.env.WHOOP_REDIRECT_URI, state));
  });

  // 2. WHOOP redirects back here with a code.
  app.get('/auth/whoop/callback', async (c) => {
    const { code, state, error } = c.req.query();
    if (error) return c.html(page('WHOOP was not connected', 'You can close this tab and try again from Lyfe.'));
    const pair = state ? await c.env.LYFE_KV.get(K.state(state)) : null;
    if (!code || !pair) return c.html(page('Sign-in expired', 'Please go back to Lyfe and tap Connect WHOOP again.'), 400);
    await c.env.LYFE_KV.delete(K.state(state!));

    const tokens = await exchangeCode(
      code,
      { clientId: c.env.WHOOP_CLIENT_ID, clientSecret: c.env.WHOOP_CLIENT_SECRET, redirectUri: c.env.WHOOP_REDIRECT_URI },
      fetchFn,
    );
    await c.env.LYFE_KV.put(K.tokens, JSON.stringify(tokens));

    // A session token lets the app call the proxy. Only its hash is kept long-term;
    // the plain token waits under the pair id (10 minutes) until the app claims it once.
    const session = randomToken();
    await c.env.LYFE_KV.put(K.session(await sha256(session)), '1');
    await c.env.LYFE_KV.put(K.pair(pair), session, { expirationTtl: 600 });
    return c.html(page('WHOOP connected', 'Go back to Lyfe. It will finish connecting by itself.'));
  });

  // 3. The app claims its session token, once.
  app.post('/auth/whoop/claim', async (c) => {
    const { pair } = await c.req.json<{ pair?: string }>().catch(() => ({ pair: undefined }));
    if (!pair) return c.json({ error: 'missing pair' }, 400);
    const session = await c.env.LYFE_KV.get(K.pair(pair));
    if (!session) return c.json({ status: 'pending' }, 202);
    await c.env.LYFE_KV.delete(K.pair(pair));
    return c.json({ session });
  });

  // Everything below needs a session token.
  app.use('/whoop/*', async (c, next) => {
    const auth = c.req.header('Authorization') ?? '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token || !(await c.env.LYFE_KV.get(K.session(await sha256(token))))) return c.json({ error: 'unauthorised' }, 401);
    await next();
  });

  async function accessToken(env: Env): Promise<string | null> {
    const raw = await env.LYFE_KV.get(K.tokens);
    if (!raw) return null;
    let t = JSON.parse(raw) as Tokens;
    if (Date.now() > t.expiresAt - 60_000) {
      t = await refreshTokens(t.refreshToken, { clientId: env.WHOOP_CLIENT_ID, clientSecret: env.WHOOP_CLIENT_SECRET }, fetchFn);
      await env.LYFE_KV.put(K.tokens, JSON.stringify(t));
    }
    return t.accessToken;
  }

  // Food lookup (Open Food Facts). Public data, so no session needed; responses are cached at the edge for a day.
  app.get('/food/search', async (c) => {
    const q = (c.req.query('q') ?? '').trim();
    if (q.length < 2 || q.length > 80) return c.json({ foods: [] });
    const foods = await searchFoods(q, fetchFn);
    return c.json({ foods }, 200, { 'Cache-Control': 'public, max-age=86400' });
  });

  app.get('/food/barcode/:code', async (c) => {
    const code = c.req.param('code');
    if (!/^\d{6,14}$/.test(code)) return c.json({ error: 'invalid barcode' }, 400);
    const food = await lookupBarcode(code, fetchFn);
    if (!food) return c.json({ error: 'not found' }, 404);
    return c.json({ food }, 200, { 'Cache-Control': 'public, max-age=86400' });
  });

  // 4. Read-only proxy, e.g. GET /whoop/v2/recovery?limit=7
  app.get('/whoop/*', async (c) => {
    const url = new URL(c.req.url);
    const path = url.pathname.replace(/^\/whoop\//, '');
    if (!isAllowedPath(path)) return c.json({ error: 'not allowed' }, 404);
    const token = await accessToken(c.env);
    if (!token) return c.json({ error: 'whoop not connected' }, 409);
    const res = await fetchFn(`${WHOOP_API_BASE}/${path}${url.search}`, { headers: { Authorization: `Bearer ${token}` } });
    return new Response(res.body, { status: res.status, headers: { 'Content-Type': 'application/json' } });
  });

  // Events the app hasn't fetched yet (ids only), then cleared.
  app.post('/whoop-events/drain', async (c) => {
    const auth = c.req.header('Authorization') ?? '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token || !(await c.env.LYFE_KV.get(K.session(await sha256(token))))) return c.json({ error: 'unauthorised' }, 401);
    const list = await c.env.LYFE_KV.list({ prefix: 'event:' });
    const events = await Promise.all(list.keys.map(async (k) => JSON.parse((await c.env.LYFE_KV.get(k.name)) ?? 'null')));
    await Promise.all(list.keys.map((k) => c.env.LYFE_KV.delete(k.name)));
    return c.json({ events: events.filter(Boolean) });
  });

  // 5. WHOOP webhooks (sleep/recovery/workout updated or deleted).
  app.post('/webhooks/whoop', async (c) => {
    const raw = await c.req.text();
    const ok = await verifyWebhook(
      c.env.WHOOP_CLIENT_SECRET,
      c.req.header('X-WHOOP-Signature-Timestamp'),
      c.req.header('X-WHOOP-Signature'),
      raw,
    );
    if (!ok) return c.json({ error: 'bad signature' }, 401);
    const evt = JSON.parse(raw) as { id?: string | number; type?: string; trace_id?: string };
    const id = String(evt.trace_id ?? `${evt.type}:${evt.id}`);
    await c.env.LYFE_KV.put(K.event(id), JSON.stringify({ type: evt.type, id: evt.id }), { expirationTtl: 14 * 86400 });
    return c.body(null, 204);
  });

  // 6. Encrypted sync between devices. Each group is one Durable Object holding
  // ciphertext only; the bearer token (kept inside the app's encrypted vault) guards it.
  app.on(['GET', 'POST'], '/sync/:group/:op{push|pull}', async (c) => {
    const group = c.req.param('group');
    if (!/^[A-Za-z0-9_-]{22,64}$/.test(group)) return c.json({ error: 'bad group' }, 400);
    const stub = c.env.SYNC.get(c.env.SYNC.idFromName(group));
    return stub.fetch(c.req.raw);
  });

  return app;
}

export { SyncRoom } from './sync';
export default createApp();
