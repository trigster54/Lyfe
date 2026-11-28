/**
 * iOS home-screen apps with a translucent status bar can lay the page out shorter than the
 * screen. Fixed elements can't be drawn below that point, so the tab bar can't be moved down;
 * instead, measure the shortfall as --ios-gap and drop the home-indicator padding it already covers.
 */
export function fixIosBottomGap() {
  const standalone = (navigator as { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches;
  if (!standalone) return;
  const update = () => {
    const portrait = window.innerHeight > window.innerWidth;
    const screenH = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    const gap = screenH - window.innerHeight;
    // Only the status-bar-sized shortfall is the bug; anything else (keyboard, split view) is left alone.
    document.documentElement.style.setProperty('--ios-gap', gap > 0 && gap <= 100 ? `${gap}px` : '0px');
  };
  update();
  window.addEventListener('resize', update);
  window.addEventListener('orientationchange', update);
}
