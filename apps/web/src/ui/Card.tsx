import type { ReactNode } from 'react';

export function Card({ title, tint, children, action }: { title: string; tint?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <header className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink-2">
          {tint && <span className="size-2 rounded-full" style={{ background: tint }} />}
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
    <header className="mb-5">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-ink-2">{subtitle}</p>}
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
