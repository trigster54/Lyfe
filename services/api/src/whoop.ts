// WHOOP API v2 helpers: OAuth, token refresh and webhook signature checks.
// Docs: https://developer.whoop.com/docs/developing/oauth

export const WHOOP_AUTH_URL = 'https://api.prod.whoop.com/oauth/oauth2/auth';
export const WHOOP_TOKEN_URL = 'https://api.prod.whoop.com/oauth/oauth2/token';
export const WHOOP_API_BASE = 'https://api.prod.whoop.com/developer';

/** `offline` is required to receive a refresh token. */
export const WHOOP_SCOPES = [
  'offline',
  'read:profile',
  'read:body_measurement',
  'read:cycles',
  'read:recovery',
  'read:sleep',
  'read:workout',
];

/** Read-only v2 endpoints the app may call through the proxy. */
export const ALLOWED_PATHS = [
  /^v2\/user\/profile\/basic$/,
  /^v2\/user\/measurement\/body$/,
  /^v2\/cycle(\/[\w-]+)?$/,
  /^v2\/cycle\/[\w-]+\/(recovery|sleep)$/,
  /^v2\/recovery$/,
  /^v2\/activity\/sleep(\/[\w-]+)?$/,
  /^v2\/activity\/workout(\/[\w-]+)?$/,
];

export function isAllowedPath(path: string): boolean {
  return ALLOWED_PATHS.some((re) => re.test(path));
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // epoch ms
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

const toTokens = (t: TokenResponse, now: number): Tokens => ({
  accessToken: t.access_token,
  refreshToken: t.refresh_token,
  expiresAt: now + t.expires_in * 1000,
});

/** WHOOP asks for an 8-character state when you generate it yourself. */
export function newState(): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export function authorizeUrl(clientId: string, redirectUri: string, state: string): string {
  const u = new URL(WHOOP_AUTH_URL);
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('client_id', clientId);
  u.searchParams.set('redirect_uri', redirectUri);
  u.searchParams.set('scope', WHOOP_SCOPES.join(' '));
  u.searchParams.set('state', state);
  return u.toString();
}

async function tokenRequest(body: Record<string, string>, fetchFn: typeof fetch): Promise<TokenResponse> {
  const res = await fetchFn(WHOOP_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
  });
  if (!res.ok) throw new Error(`WHOOP token request failed: ${res.status}`);
  return res.json();
}

export async function exchangeCode(
  code: string,
  opts: { clientId: string; clientSecret: string; redirectUri: string },
  fetchFn: typeof fetch = fetch,
  now = Date.now(),
): Promise<Tokens> {
  const t = await tokenRequest(
    {
      grant_type: 'authorization_code',
      code,
      client_id: opts.clientId,
      client_secret: opts.clientSecret,
      redirect_uri: opts.redirectUri,
    },
    fetchFn,
  );
  return toTokens(t, now);
}

/** Each refresh invalidates the previous tokens, so callers must store the result before anything else refreshes. */
export async function refreshTokens(
  refreshToken: string,
  opts: { clientId: string; clientSecret: string },
  fetchFn: typeof fetch = fetch,
  now = Date.now(),
): Promise<Tokens> {
  const t = await tokenRequest(
    {
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: opts.clientId,
      client_secret: opts.clientSecret,
      scope: 'offline',
    },
    fetchFn,
  );
  return toTokens(t, now);
}

function b64(buf: ArrayBuffer): string {
  let s = '';
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s);
}

/** Webhook signature: base64(HMAC-SHA256(clientSecret, timestamp + rawBody)). */
export async function webhookSignature(secret: string, timestamp: string, rawBody: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(await crypto.subtle.sign('HMAC', key, enc.encode(timestamp + rawBody)));
}

export async function verifyWebhook(
  secret: string,
  timestamp: string | null | undefined,
  signature: string | null | undefined,
  rawBody: string,
  now = Date.now(),
  maxAgeMs = 5 * 60_000,
): Promise<boolean> {
  if (!timestamp || !signature) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(now - ts) > maxAgeMs) return false;
  const expected = await webhookSignature(secret, timestamp, rawBody);
  if (expected.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}
