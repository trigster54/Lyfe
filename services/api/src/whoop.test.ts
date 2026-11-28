import { describe, expect, it } from 'vitest';
import { authorizeUrl, isAllowedPath, newState, verifyWebhook, webhookSignature } from './whoop';

describe('whoop helpers', () => {
  it('builds an authorise URL with offline scope and 8-char state', () => {
    const s = newState();
    expect(s).toMatch(/^[A-Za-z0-9]{8}$/);
    const u = new URL(authorizeUrl('cid', 'https://x/cb', s));
    expect(u.searchParams.get('scope')).toContain('offline');
    expect(u.searchParams.get('state')).toBe(s);
  });

  it('allows only read endpoints', () => {
    expect(isAllowedPath('v2/recovery')).toBe(true);
    expect(isAllowedPath('v2/activity/sleep/abc-123')).toBe(true);
    expect(isAllowedPath('v2/cycle/42/recovery')).toBe(true);
    expect(isAllowedPath('v2/user/access')).toBe(false);
    expect(isAllowedPath('../oauth/oauth2/token')).toBe(false);
  });

  it('verifies webhook signatures and rejects tampering or stale timestamps', async () => {
    const now = 1_800_000_000_000;
    const ts = String(now);
    const body = '{"user_id":1,"id":"a","type":"recovery.updated","trace_id":"t"}';
    const sig = await webhookSignature('secret', ts, body);
    expect(await verifyWebhook('secret', ts, sig, body, now)).toBe(true);
    expect(await verifyWebhook('secret', ts, sig, body + ' ', now)).toBe(false);
    expect(await verifyWebhook('other', ts, sig, body, now)).toBe(false);
    expect(await verifyWebhook('secret', ts, sig, body, now + 10 * 60_000)).toBe(false);
    expect(await verifyWebhook('secret', null, sig, body, now)).toBe(false);
  });
});
