import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft } from 'lucide-react';

/**
 * A form or picker shown as its own page in the normal page flow, in place of the current screen.
 * Pop-up overlays pinned to the screen misbehave on iPhone home-screen apps (they shift and stop
 * taking taps when the keyboard or date picker opens), so nothing here is position: fixed.
 */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useLayoutEffect(() => setSlot(document.getElementById('sheet-slot')), []);
  useEffect(() => {
    const y = window.scrollY;
    window.scrollTo(0, 0);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      requestAnimationFrame(() => window.scrollTo(0, y));
    };
  }, []);
  if (!slot) return null;
  return createPortal(
    <section role="dialog" aria-label={title} className="enter">
      <button type="button" onClick={onClose} className="-ml-1 mb-2 flex items-center gap-0.5 py-1 text-[15px] text-ink-2">
        <ChevronLeft className="size-5" /> Back
      </button>
      <h1 className="display mb-4 text-[28px] leading-tight font-semibold">{title}</h1>
      {children}
    </section>,
    slot,
  );
}
