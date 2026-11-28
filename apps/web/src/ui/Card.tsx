import type { ReactNode } from 'react';

export function Card({ title, children, action }: { title: string; tint?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-2xl bg-surface p-4">
      <header className="mb-3 flex min-h-5 items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-5">
      <h1 className="text-[30px] leading-tight font-bold tracking-tight">{title}</h1>
      {subtitle && <p className="mt-0.5 text-[15px] text-ink-2">{subtitle}</p>}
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
