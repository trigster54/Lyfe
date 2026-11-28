// End-to-end encrypted sync between Sam's devices.
//
// Each sync group is one Durable Object. It stores records exactly as the app's
// vault stores them (ciphertext + iv, plus collection/id/updatedAt), so the server
// never sees plaintext and never holds a key that could decrypt anything.
// Every write gets a server sequence number; devices pull "everything after N".

export interface SyncRecord {
  key: string; // `${collection}:${id}`
  collection: string;
  id: string;
  updatedAt: number;
  iv?: string;
  ct?: string;
  deleted?: boolean;
}

/** The parts of DurableObjectStorage this uses, so tests can pass a Map-backed fake. */
export interface KvStorage {
  get<T>(key: string): Promise<T | undefined>;
  put(entries: Record<string, unknown>): Promise<void>;
  list<T>(opts: { prefix: string; start?: string; limit?: number }): Promise<Map<string, T>>;
}

const MAX_BATCH = 200;
const MAX_CT = 512 * 1024;
const pad = (n: number) => String(n).padStart(12, '0');

export function validRecord(r: unknown): r is SyncRecord {
  const x = r as SyncRecord;
  return (
    !!x &&
    typeof x.collection === 'string' &&
    typeof x.id === 'string' &&
    x.key === `${x.collection}:${x.id}` &&
    x.key.length <= 300 &&
    typeof x.updatedAt === 'number' &&
    (x.deleted === true ? x.ct === undefined : typeof x.iv === 'string' && typeof x.ct === 'string' && x.ct.length <= MAX_CT)
  );
}

async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('');
}

export class SyncStore {
  constructor(private readonly s: KvStorage) {}

  /** The first token used claims the group; after that it must match. */
  async authorise(token: string): Promise<boolean> {
    if (token.length < 32) return false;
    const h = await sha256(token);
    const saved = await this.s.get<string>('auth');
    if (!saved) {
      await this.s.put({ auth: h });
      return true;
    }
    return saved === h;
  }

  /** Last write wins by the device's updatedAt. Returns the new cursor. */
  async push(records: SyncRecord[]): Promise<{ accepted: number; cursor: number }> {
    if (records.length > MAX_BATCH) throw new Error('batch too large');
    let seq = (await this.s.get<number>('seq')) ?? 0;
    let accepted = 0;
    const entries: Record<string, unknown> = {};
    for (const r of records) {
      const existing = (entries[`r:${r.key}`] as (SyncRecord & { seq: number }) | undefined) ?? (await this.s.get<SyncRecord & { seq: number }>(`r:${r.key}`));
      if (existing && existing.updatedAt >= r.updatedAt) continue;
      seq++;
      const clean: SyncRecord = r.deleted
        ? { key: r.key, collection: r.collection, id: r.id, updatedAt: r.updatedAt, deleted: true }
        : { key: r.key, collection: r.collection, id: r.id, updatedAt: r.updatedAt, iv: r.iv, ct: r.ct };
      entries[`r:${r.key}`] = { ...clean, seq };
      entries[`s:${pad(seq)}`] = r.key;
      accepted++;
      // Durable Object storage takes at most 128 keys per put.
      if (Object.keys(entries).length >= 120) {
        entries.seq = seq;
        await this.s.put({ ...entries });
        for (const k of Object.keys(entries)) delete entries[k];
      }
    }
    entries.seq = seq;
    await this.s.put(entries);
    return { accepted, cursor: seq };
  }

  /** Records changed after `since`, oldest first, and the cursor to ask from next. */
  async pull(since: number, limit = 300): Promise<{ records: SyncRecord[]; cursor: number; more: boolean }> {
    const idx = await this.s.list<string>({ prefix: 's:', start: `s:${pad(since + 1)}`, limit: limit + 1 });
    const keys = [...idx.entries()].slice(0, limit);
    const out: SyncRecord[] = [];
    let cursor = since;
    for (const [sk, key] of keys) {
      const seq = Number(sk.slice(2));
      cursor = seq;
      const r = await this.s.get<SyncRecord & { seq: number }>(`r:${key}`);
      // Skip index entries superseded by a later write of the same record.
      if (!r || r.seq !== seq) continue;
      const { seq: _seq, ...rec } = r;
      out.push(rec);
    }
    return { records: out, cursor, more: idx.size > limit };
  }
}

/** Durable Object wrapper. Routes: POST /push {records}, GET /pull?since=N. */
export class SyncRoom {
  private store: SyncStore;
  constructor(ctx: { storage: KvStorage }) {
    this.store = new SyncStore(ctx.storage);
  }

  async fetch(req: Request): Promise<Response> {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
    if (!(await this.store.authorise(token))) return Response.json({ error: 'unauthorised' }, { status: 401 });
    const url = new URL(req.url);
    if (req.method === 'POST' && url.pathname.endsWith('/push')) {
      const body = (await req.json().catch(() => null)) as { records?: unknown[] } | null;
      const records = body?.records;
      if (!Array.isArray(records) || records.length > MAX_BATCH || !records.every(validRecord)) return Response.json({ error: 'bad records' }, { status: 400 });
      return Response.json(await this.store.push(records));
    }
    if (req.method === 'GET' && url.pathname.endsWith('/pull')) {
      const since = Math.max(0, Number(url.searchParams.get('since')) || 0);
      return Response.json(await this.store.pull(since));
    }
    return Response.json({ error: 'not found' }, { status: 404 });
  }
}
