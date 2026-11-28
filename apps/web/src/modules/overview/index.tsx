import { BackupNudge } from '../../ui/BackupCard';
import { Sun } from 'lucide-react';
import type { LyfeModule } from '../../core/modules';
import { prettyDate } from '../../lib/date';
import { Card, PageHeader } from '../../ui/Card';
import { modules } from '../index';
import { TodayDials } from './TodayDials';

function greeting(h = new Date().getHours()) {
  return h < 5 ? 'Still up?' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function OverviewScreen() {
  const cards = modules.filter((m) => m.OverviewCard);
  const upcoming = modules.filter((m) => m.id !== 'overview' && !m.OverviewCard);
  return (
    <>
      <PageHeader title={greeting()} subtitle={prettyDate()} />
      <div className="grid gap-4 md:grid-cols-2">
        <TodayDials />
        <BackupNudge />
        {cards.map((m) => {
          const C = m.OverviewCard!;
          return <C key={m.id} />;
        })}
        {upcoming.length > 0 && (
          <Card title="Coming to your overview">
            <ul className="space-y-2 text-sm">
              {upcoming.map((m) => (
                <li key={m.id} className="flex items-center gap-2">
                  <m.icon className="size-4" style={{ color: m.tint }} />
                  <span className="font-medium">{m.name}</span>
                  <span className="ml-auto text-ink-2">Phase {m.phase}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}

export const overview: LyfeModule = {
  id: 'overview',
  name: 'Today',
  shortName: 'Today',
  icon: Sun,
  tint: 'var(--ember)',
  phase: 1,
  primary: true,
  Screen: OverviewScreen,
};
