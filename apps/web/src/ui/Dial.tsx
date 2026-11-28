import { useEffect, useState, type ReactNode } from 'react';

/**
 * A slim 270-degree arc gauge: the main way Lyfe shows a single number.
 * `pct` is 0..1. The arc sweeps in from empty when it first appears.
 */
export function Dial({
  pct,
  colour,
  size = 96,
  stroke,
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

  const w = stroke ?? Math.max(5, Math.round(size / 15));
  const r = size / 2 - w / 2 - 1;
  const c = 2 * Math.PI * r;
  const track = c * 0.75;
  const rotate = `rotate(135 ${size / 2} ${size / 2})`;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--surface-2)"
          strokeWidth={w}
          strokeLinecap="round"
          strokeDasharray={`${track} ${c}`}
          transform={rotate}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={colour}
          strokeWidth={w}
          strokeLinecap="round"
          strokeDasharray={`${track * shown} ${c}`}
          opacity={shown > 0 ? 1 : 0}
          transform={rotate}
          style={{ transition: 'stroke-dasharray 900ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
