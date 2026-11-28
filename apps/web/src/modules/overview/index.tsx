import { Sun } from 'lucide-react';
import type { LyfeModule } from '../../core/modules';
import { prettyDate } from '../../lib/date';
import { BackupNudge } from '../../ui/BackupCard';
import { List } from '../../ui/List';
import { modules } from '../index';
import { TodayDials } from './TodayDials';

function greeting(h = new Date().getHours()) {
  return h < 5 ? 'Still up?' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function OverviewScreen() {
  const rows = modules.filter((m) => m.OverviewCard);
  return (
    <>
      <header className="mb-5">
        <p className="text-[13px] font-medium text-ink-2">{prettyDate()}</p>
        <h1 className="text-[30px] leading-tight font-bold tracking-tight">{greeting()}</h1>
      </header>
      <div className="space-y-6">
        <TodayDials />
        <BackupNudge />
        <List title="Today">
          {rows.map((m) => {
            const C = m.OverviewCard!;
            return <C key={m.id} />;
          })}
        </List>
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
