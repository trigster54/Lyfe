import { registerSW } from 'virtual:pwa-register';

/**
 * Keep the installed app current. Home-screen apps on iPhone rarely do a full
 * reload, so check for a new version on launch, whenever the app comes back
 * to the foreground, and hourly. When one is found, the page reloads into it.
 */
export function registerPwa() {
  if (!('serviceWorker' in navigator)) return;
  registerSW({
    immediate: true,
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      const check = () => reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) check();
      });
      setInterval(check, 60 * 60_000);
    },
  });
}
