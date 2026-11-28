/**
 * iOS home-screen apps with a translucent status bar can lay the page out shorter than the
 * screen, so anything pinned to the bottom (the tab bar, sheets) floats above an empty strip.
 * Measure the missing height and expose it as --ios-gap so those elements can reach the real edge.
 */
export function fixIosBottomGap() {
  const standalone = (navigator as { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches;
  if (!standalone) return;
  const update = () => {
    const portrait = window.innerHeight > window.innerWidth;
    const screenH = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    const gap = screenH - window.innerHeight;
    // Only the status-bar-sized shortfall is the bug; anything else (keyboard, split view) is left alone.
    document.documentElement.style.setProperty('--ios-gap', gap > 0 && gap <= 70 ? `${gap}px` : '0px');
  };
  update();
  window.addEventListener('resize', update);
  window.addEventListener('orientationchange', update);
}
