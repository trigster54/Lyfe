import { useEffect, useState, type ReactNode } from 'react';

/** A thin full-circle ring with a number in the middle. `pct` is 0..1 and sweeps in on first show. */
export function Ring({
  pct,
  colour,
  size = 104,
  stroke = 7,
  children,
  label,
}: {
  pct: number | null;
  colour: string;
  size?: number;
  stroke?: number;
  children?: ReactNode;
  label: string;
}) {
  const target = pct == null ? 0 : Math.max(0, Math.min(1, pct));
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(target));
    return () => cancelAnimationFrame(id);
  }, [target]);
  const r = size / 2 - stroke / 2 - 1;
  const c = 2 * Math.PI * r;
  const mid = size / 2;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={mid} cy={mid} r={r} fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth={stroke} />
        <circle
          cx={mid}
          cy={mid}
          r={r}
          fill="none"
          stroke={colour}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${c * shown} ${c}`}
          opacity={shown > 0 ? 1 : 0}
          style={{ transition: 'stroke-dasharray 1000ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-center">{children}</div>
    </div>
  );
}
