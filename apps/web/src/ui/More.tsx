import { Lock, Settings } from 'lucide-react';
import { modules } from '../modules';
import { useSession } from '../core/session';
import { PageHeader } from './Card';
import { List, Row } from './List';
import { pathFor } from './Shell';

export function More() {
  const { lock } = useSession();
  return (
    <>
      <PageHeader title="More" />
      <div className="space-y-6">
        <List>
          {modules
            .filter((m) => !m.primary)
            .map((m) => (
              <Row key={m.id} to={pathFor(m.id)} icon={m.icon} tint={m.tint} title={m.name} />
            ))}
        </List>
        <List>
          <Row to="/settings" icon={Settings} title="Settings" detail="Sync, backup and passcode" />
        </List>
        <button
          type="button"
          onClick={lock}
          className="press flex w-full items-center justify-center gap-2 panel py-3.5 text-[15px] font-medium"
        >
          <Lock className="size-4" /> Lock now
        </button>
        <p className="num text-center text-[12px] text-ink-2/70">Version {__BUILD__}</p>
      </div>
    </>
  );
}
