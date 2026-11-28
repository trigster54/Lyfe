import { ArrowLeft } from 'lucide-react';
import { BoxBreathing, Grounding, SupportLines } from '../modules/health/Support';
import { Card, PageHeader } from './Card';

/** Support page that works without unlocking, so help is never behind a passcode. */
export function Help() {
  return (
    <main className="pt-safe-6 mx-auto max-w-md space-y-4 px-5 pb-16">
      <a href="/" className="inline-flex items-center gap-1 text-sm text-ink-2">
        <ArrowLeft className="size-4" /> Back to Lyfe
      </a>
      <PageHeader title="Support, right now" subtitle="You don't have to get through this alone." />
      <Card title="Talk to someone" tint="var(--health)">
        <SupportLines />
      </Card>
      <Card title="Slow your breathing" tint="var(--health)">
        <BoxBreathing />
      </Card>
      <Card title="Ground yourself" tint="var(--health)">
        <Grounding />
      </Card>
      <p className="text-center text-xs text-ink-2">Your own crisis plan is in Health, under Crisis plan, once you unlock.</p>
    </main>
  );
}
