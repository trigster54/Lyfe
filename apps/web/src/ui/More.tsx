import { Link } from 'react-router-dom';
import { ChevronRight, Lock, Settings } from 'lucide-react';
import { modules } from '../modules';
import { useSession } from '../core/session';
import { PageHeader } from './Card';
import { pathFor } from './Shell';

export function More() {
  const { lock } = useSession();
  const row = 'flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3';
  return (
    <>
      <PageHeader title="More" />
      <div className="space-y-2">
        {modules
          .filter((m) => !m.primary)
          .map((m) => (
            <Link key={m.id} to={pathFor(m.id)} className={row}>
              <m.icon className="size-5" style={{ color: m.tint }} />
              <span className="font-medium">{m.name}</span>
              <ChevronRight className="ml-auto size-4 text-ink-2" />
            </Link>
          ))}
        <Link to="/settings" className={row}>
          <Settings className="size-5 text-ink-2" />
          <span className="font-medium">Settings</span>
          <ChevronRight className="ml-auto size-4 text-ink-2" />
        </Link>
        <button onClick={lock} className={`${row} w-full text-left`}>
          <Lock className="size-5 text-ink-2" />
          <span className="font-medium">Lock now</span>
        </button>
      </div>
    </>
  );
}
