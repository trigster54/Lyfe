// Lyfe backend: a tiny Cloudflare Worker that
//  1. runs the WHOOP OAuth sign-in (it holds the client secret),
//  2. proxies read-only WHOOP API calls for the app, refreshing tokens as needed,
//  3. receives WHOOP webhooks and queues "something changed" events for the app.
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

export interface Env {
  LYFE_KV: KVNamespace;
  WHOOP_CLIENT_ID: string;
  WHOOP_CLIENT_SECRET: string;
  WHOOP_REDIRECT_URI: string;
  APP_ORIGIN: string;
}

const K = {
  state: (s: string) => `oauth-state:${s}`,
  tokens: 'whoop:tokens',
  session: (hash: string) => `session:${hash}`,
  event: (id: string) => `event:${id}`,
};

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

  app.get('/health', (c) => c.json({ ok: true }));

  // 1. Start WHOOP sign-in.
  app.get('/auth/whoop/start', async (c) => {
    const state = newState();
    await c.env.LYFE_KV.put(K.state(state), '1', { expirationTtl: 600 });
    return c.redirect(authorizeUrl(c.env.WHOOP_CLIENT_ID, c.env.WHOOP_REDIRECT_URI, state));
  });

  // 2. WHOOP redirects back here with a code.
  app.get('/auth/whoop/callback', async (c) => {
    const { code, state, error } = c.req.query();
    if (error) return c.redirect(`${c.env.APP_ORIGIN}/health?whoop=denied`);
    if (!code || !state || !(await c.env.LYFE_KV.get(K.state(state)))) return c.text('Invalid or expired sign-in. Please try again.', 400);
    await c.env.LYFE_KV.delete(K.state(state));

    const tokens = await exchangeCode(
      code,
      { clientId: c.env.WHOOP_CLIENT_ID, clientSecret: c.env.WHOOP_CLIENT_SECRET, redirectUri: c.env.WHOOP_REDIRECT_URI },
      fetchFn,
    );
    await c.env.LYFE_KV.put(K.tokens, JSON.stringify(tokens));

    // A session token lets this device call the proxy. Only its hash is stored here;
    // the app keeps the token itself inside its encrypted vault.
    const session = randomToken();
    await c.env.LYFE_KV.put(K.session(await sha256(session)), '1');
    return c.redirect(`${c.env.APP_ORIGIN}/health#whoop-session=${session}`);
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

  // 3. Read-only proxy, e.g. GET /whoop/v2/recovery?limit=7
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

  // 4. WHOOP webhooks (sleep/recovery/workout updated or deleted).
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

  return app;
}

export default createApp();
