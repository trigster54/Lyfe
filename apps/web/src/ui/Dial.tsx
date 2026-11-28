import type { ReactNode } from 'react';

/**
 * A thick, softly glowing arc gauge: the main way Lyfe shows a single number.
 * `pct` is 0..1. The arc opens at the bottom so the value reads like a dial, not a pie.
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
  const w = stroke ?? Math.max(6, Math.round(size / 11));
  const r = size / 2 - w / 2 - 2;
  const c = 2 * Math.PI * r;
  const sweep = 0.75; // 270 degrees
  const track = c * sweep;
  const p = pct == null ? 0 : Math.max(0, Math.min(1, pct));
  const rotate = `rotate(135 ${size / 2} ${size / 2})`;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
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
        {p > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={colour}
            strokeWidth={w}
            strokeLinecap="round"
            strokeDasharray={`${track * p} ${c}`}
            transform={rotate}
            style={{ filter: `drop-shadow(0 0 ${Math.round(size / 16)}px ${colour})`, transition: 'stroke-dasharray 600ms ease' }}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
