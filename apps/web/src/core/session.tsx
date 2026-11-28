import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createDataKey, unwrapDataKey } from '../lib/crypto';
import { checkPasscode, restoreBackup, type Backup } from '../lib/backup';
import { syncNow } from '../lib/sync';
import { unlockWithBiometric } from '../lib/biometric';
import { Vault, getWrappedKey, setWrappedKey } from '../lib/vault';

type Status = 'loading' | 'new' | 'locked' | 'unlocked';

interface Session {
  status: Status;
  vault: Vault | null;
  setUp(passcode: string): Promise<void>;
  unlock(passcode: string): Promise<boolean>;
  /** Face ID / Windows Hello. False if cancelled or not set up. */
  unlockBiometric(): Promise<boolean>;
  /** Replaces this device's data with a backup and unlocks it. False if the passcode doesn't open it. */
  restore(b: Backup, passcode: string): Promise<boolean>;
  lock(): void;
}

const SessionContext = createContext<Session | null>(null);

/** Lock after this long with no interaction, or this long in the background. */
export const IDLE_LOCK_MS = 10 * 60_000;
export const BACKGROUND_LOCK_MS = 60_000;

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [vault, setVault] = useState<Vault | null>(null);
  const lastActive = useRef(Date.now());
  const hiddenAt = useRef<number | null>(null);

  useEffect(() => {
    getWrappedKey().then((w) => setStatus(w ? 'locked' : 'new'));
    // Ask the browser not to evict our data under storage pressure.
    navigator.storage?.persist?.().catch(() => {});
  }, []);

  const lock = useCallback(() => {
    setVault(null);
    setStatus((s) => (s === 'unlocked' ? 'locked' : s));
  }, []);

  const setUp = useCallback(async (passcode: string) => {
    const { key, wrapped } = await createDataKey(passcode);
    await setWrappedKey(wrapped);
    setVault(new Vault(key));
    setStatus('unlocked');
  }, []);

  const unlock = useCallback(async (passcode: string) => {
    const w = await getWrappedKey();
    if (!w) return false;
    const key = await unwrapDataKey(w, passcode);
    if (!key) return false;
    lastActive.current = Date.now();
    setVault(new Vault(key));
    setStatus('unlocked');
    return true;
  }, []);

  const unlockBiometric = useCallback(async () => {
    const key = await unlockWithBiometric();
    if (!key) return false;
    lastActive.current = Date.now();
    setVault(new Vault(key));
    setStatus('unlocked');
    return true;
  }, []);

  const restore = useCallback(
    async (b: Backup, passcode: string) => {
      if (!(await checkPasscode(b, passcode))) return false;
      await restoreBackup(b);
      return unlock(passcode);
    },
    [unlock],
  );

  // Sync with other devices while unlocked: on unlock, every minute, and when the app is hidden.
  useEffect(() => {
    if (status !== 'unlocked' || !vault) return;
    const run = () => syncNow(vault).catch(() => {});
    run();
    const timer = setInterval(() => !document.hidden && run(), 60_000);
    const onVis = () => run();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [status, vault]);

  // Auto-lock: idle timer and background timer.
  useEffect(() => {
    if (status !== 'unlocked') return;
    const touch = () => (lastActive.current = Date.now());
    const onVis = () => {
      if (document.hidden) hiddenAt.current = Date.now();
      else if (hiddenAt.current && Date.now() - hiddenAt.current > BACKGROUND_LOCK_MS) lock();
    };
    const timer = setInterval(() => {
      if (Date.now() - lastActive.current > IDLE_LOCK_MS) lock();
    }, 15_000);
    const events = ['pointerdown', 'keydown', 'scroll'] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, touch));
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [status, lock]);

  return (
    <SessionContext.Provider value={{ status, vault, setUp, unlock, unlockBiometric, restore, lock }}>{children}</SessionContext.Provider>
  );
}

export function useSession(): Session {
  const s = useContext(SessionContext);
  if (!s) throw new Error('useSession outside SessionProvider');
  return s;
}

/** The unlocked vault. Only call inside screens rendered after unlock. */
export function useVault(): Vault {
  const { vault } = useSession();
  if (!vault) throw new Error('Vault is locked');
  return vault;
}
