// Encrypted backups. A backup is the vault exactly as stored: the passcode-wrapped
// data key plus every record's ciphertext. Nothing is decrypted to make it, and the
// passcode that was current at backup time is needed to restore it.

import { unwrapDataKey, type WrappedKey } from './crypto';
import { db, getWrappedKey } from './vault';

export interface Backup {
  app: 'lyfe';
  format: 1;
  createdAt: string;
  wrappedKey: WrappedKey;
  records: { key: string; collection: string; id: string; updatedAt: number; iv: string; ct: string }[];
}

export async function makeBackup(): Promise<Backup> {
  const d = await db();
  const wrappedKey = await getWrappedKey();
  if (!wrappedKey) throw new Error('Nothing to back up yet');
  const records = await d.getAll('records');
  return { app: 'lyfe', format: 1, createdAt: new Date().toISOString(), wrappedKey, records };
}

export function parseBackup(text: string): Backup {
  const b = JSON.parse(text) as Partial<Backup>;
  if (b.app !== 'lyfe' || b.format !== 1 || !b.wrappedKey || !Array.isArray(b.records)) throw new Error('This is not a Lyfe backup file.');
  for (const r of b.records)
    if (typeof r.key !== 'string' || typeof r.iv !== 'string' || typeof r.ct !== 'string' || r.key !== `${r.collection}:${r.id}`) throw new Error('This backup file is damaged.');
  return b as Backup;
}

/** True when the passcode opens this backup. */
export const checkPasscode = async (b: Backup, passcode: string) => (await unwrapDataKey(b.wrappedKey, passcode)) !== null;

/** Replaces everything on this device with the backup. Check the passcode first. */
export async function restoreBackup(b: Backup): Promise<void> {
  const d = await db();
  const tx = d.transaction(['records', 'meta'], 'readwrite');
  await tx.objectStore('records').clear();
  await tx.objectStore('meta').clear();
  await tx.objectStore('meta').put(b.wrappedKey, 'wrappedKey');
  await tx.objectStore('meta').put(Date.parse(b.createdAt), 'lastBackup');
  for (const r of b.records) await tx.objectStore('records').put(r);
  await tx.done;
}

export async function lastBackupAt(): Promise<number | undefined> {
  return (await (await db()).get('meta', 'lastBackup')) as number | undefined;
}

export async function markBackedUp(): Promise<void> {
  await (await db()).put('meta', Date.now(), 'lastBackup');
}

export async function recordCount(): Promise<number> {
  return (await db()).count('records');
}

/** Saves the backup: the share sheet where it can take files (iPhone: Save to Files), otherwise a download. */
export async function saveBackup(b: Backup): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const name = `lyfe-backup-${b.createdAt.slice(0, 10)}.json`;
  const file = new File([JSON.stringify(b)], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Lyfe backup' });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
