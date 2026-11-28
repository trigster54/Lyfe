import type { ComponentType, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

/** A grouped list: one surface, hairline dividers between rows. Empty rows (null) simply don't render. */
export function List({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section>
      {title && <h2 className="mb-2 px-1 text-[13px] font-medium text-ink-2">{title}</h2>}
      <div className="overflow-hidden panel [&>*+*]:border-t [&>*+*]:border-white/[0.06]">{children}</div>
    </section>
  );
}

/** One tappable line: icon, what it is, a short detail, and the number on the right. */
export function Row({
  to,
  icon: Icon,
  tint = 'var(--ink-2)',
  title,
  detail,
  value,
  alert,
}: {
  to: string;
  icon: ComponentType<{ className?: string; style?: React.CSSProperties }>;
  tint?: string;
  title: ReactNode;
  detail?: ReactNode;
  value?: ReactNode;
  alert?: boolean;
}) {
  return (
    <Link to={to} className="press flex min-h-[60px] items-center gap-3 px-4 py-3 active:bg-white/[0.03]">
      <span
        className="grid size-8 shrink-0 place-items-center rounded-[10px]"
        style={{ background: `color-mix(in srgb, ${tint} 14%, transparent)` }}
      >
        <Icon className="size-[17px]" style={{ color: tint }} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{title}</span>
        {detail && <span className={`block truncate text-[13px] ${alert ? 'text-danger' : 'text-ink-2'}`}>{detail}</span>}
      </span>
      {value != null && <span className="num shrink-0 text-[15px] font-semibold">{value}</span>}
      <ChevronRight className="size-4 shrink-0 text-ink-2/50" />
    </Link>
  );
}
