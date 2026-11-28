import type { ReactNode } from 'react';

export function Card({ title, tint, children, action }: { title: string; tint?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-3xl bg-surface p-5 ring-1 ring-white/[0.04]">
      <header className="mb-4 flex min-h-5 items-center justify-between gap-2">
        <h2 className="label flex items-center gap-2">
          {tint && <span className="size-1.5 rounded-full" style={{ background: tint, boxShadow: `0 0 8px ${tint}` }} />}
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-6">
      {subtitle && <p className="label mb-1">{subtitle}</p>}
      <h1 className="text-[32px] leading-tight font-extrabold tracking-tight">{title}</h1>
    </header>
  );
}

export function ComingSoon({ phase, features }: { phase: number; features: string[] }) {
  return (
    <Card title={`Arrives in Phase ${phase}`}>
      <ul className="space-y-2 text-sm">
        {features.map((f) => (
          <li key={f} className="flex gap-2">
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-ink-2" />
            {f}
          </li>
        ))}
      </ul>
    </Card>
  );
}
