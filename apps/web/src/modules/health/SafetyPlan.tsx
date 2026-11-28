import { useEffect, useState } from 'react';
import { Phone, Trash2 } from 'lucide-react';
import { useVault } from '../../core/session';
import { Card } from '../../ui/Card';
import { EMPTY_PLAN, SAFETY_PLAN, type Contact, type SafetyPlan } from './ptsd';
import { BoxBreathing, Grounding, SupportLines } from './Support';

type ListKey = 'warningSigns' | 'coping' | 'places' | 'safeEnvironment' | 'reasons';
type ContactKey = 'people' | 'professionals';

type Section = ({ kind: 'list'; key: ListKey } | { kind: 'contacts'; key: ContactKey }) & { title: string; hint: string };

const SECTIONS: Section[] = [
  {
    kind: 'list',
    key: 'warningSigns',
    title: '1. My warning signs',
    hint: 'Thoughts, feelings or situations that tell me a crisis may be building.',
  },
  { kind: 'list', key: 'coping', title: '2. Things I can do on my own', hint: 'What helps take my mind off things, even a little.' },
  {
    kind: 'list',
    key: 'places',
    title: '3. Places and people that help me feel better',
    hint: 'A café, a friend’s house, the gym, a walk by the river.',
  },
  {
    kind: 'contacts',
    key: 'people',
    title: '4. People I can ask for help',
    hint: 'Friends or family I can call and tell how I’m feeling.',
  },
  {
    kind: 'contacts',
    key: 'professionals',
    title: '5. Professionals I can contact',
    hint: 'GP, therapist, crisis team, Combat Stress or other services.',
  },
  { kind: 'list', key: 'safeEnvironment', title: '6. Making where I am safer', hint: 'Steps I can take to keep myself safe right now.' },
  { kind: 'list', key: 'reasons', title: '7. What matters to me', hint: 'People, plans and things worth staying safe for.' },
];

const field = 'w-full rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm outline-none focus:border-health';

function ContactsEditor({ value, onChange }: { value: Contact[]; onChange: (c: Contact[]) => void }) {
  const rows = [...value, { name: '', phone: '' }];
  return (
    <div className="space-y-2">
      {rows.map((c, i) => (
        <div key={i} className="flex gap-2">
          <input
            className={field}
            placeholder="Name"
            value={c.name}
            onChange={(e) => onChange(rows.map((r, j) => (j === i ? { ...r, name: e.target.value } : r)).filter((r) => r.name || r.phone))}
          />
          <input
            className={field}
            placeholder="Phone"
            inputMode="tel"
            value={c.phone}
            onChange={(e) => onChange(rows.map((r, j) => (j === i ? { ...r, phone: e.target.value } : r)).filter((r) => r.name || r.phone))}
          />
          {i < value.length && (
            <button
              type="button"
              aria-label={`Remove ${c.name || 'contact'}`}
              onClick={() => onChange(value.filter((_, j) => j !== i))}
              className="px-1 text-ink-2"
            >
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

function Editor({ initial, onSave, onCancel }: { initial: SafetyPlan; onSave: (p: SafetyPlan) => void; onCancel: () => void }) {
  const [plan, setPlan] = useState(initial);
  const [text, setText] = useState(
    () =>
      Object.fromEntries(
        SECTIONS.filter((s) => s.kind === 'list').map((s) => [s.key, (initial[s.key as ListKey] as string[]).join('\n')]),
      ) as Record<ListKey, string>,
  );
  return (
    <Card title="Edit my crisis plan" tint="var(--health)">
      <div className="space-y-4">
        {SECTIONS.map((s) => (
          <div key={s.key}>
            <div className="text-sm font-semibold">{s.title}</div>
            <p className="mb-1.5 text-xs text-ink-2">{s.hint}</p>
            {s.kind === 'list' ? (
              <textarea
                aria-label={s.title}
                className={field}
                rows={3}
                placeholder="One per line"
                value={text[s.key]}
                onChange={(e) => setText({ ...text, [s.key]: e.target.value })}
              />
            ) : (
              <ContactsEditor value={plan[s.key]} onChange={(c) => setPlan({ ...plan, [s.key]: c })} />
            )}
          </div>
        ))}
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="flex-1 rounded-xl border border-line py-2.5">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              const lists = Object.fromEntries(
                Object.entries(text).map(([k, v]) => [
                  k,
                  v
                    .split('\n')
                    .map((x) => x.trim())
                    .filter(Boolean),
                ]),
              ) as Record<ListKey, string[]>;
              onSave({
                ...plan,
                ...lists,
                people: plan.people.filter((c) => c.phone),
                professionals: plan.professionals.filter((c) => c.phone),
              });
            }}
            className="press flex-[2] rounded-full bg-ink py-2.5 font-semibold text-bg"
          >
            Save plan
          </button>
        </div>
      </div>
    </Card>
  );
}

function PlanView({ plan }: { plan: SafetyPlan }) {
  return (
    <Card title="My crisis plan" tint="var(--health)">
      <div className="space-y-4">
        {SECTIONS.map((s) => {
          const items = plan[s.key];
          if (!items.length) return null;
          return (
            <div key={s.key}>
              <div className="mb-1 text-sm font-semibold">{s.title}</div>
              {s.kind === 'list' ? (
                <ul className="space-y-1 text-sm">
                  {(items as string[]).map((x) => (
                    <li key={x} className="flex gap-2">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-health" />
                      {x}
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="space-y-1.5">
                  {(items as Contact[]).map((c) => (
                    <li key={c.name + c.phone}>
                      <a
                        href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}
                        className="flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm"
                      >
                        <Phone className="size-4 text-health" />
                        <span className="flex-1 font-medium">{c.name || c.phone}</span>
                        <span className="text-ink-2">{c.phone}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export function PlanTab() {
  const vault = useVault();
  const [plan, setPlan] = useState<SafetyPlan | null>(null);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    vault.get<SafetyPlan>(SAFETY_PLAN, 'me').then((p) => setPlan({ ...EMPTY_PLAN, ...p }));
  }, [vault]);
  if (!plan) return null;
  const empty = Object.values(plan).every((v) => v.length === 0);

  return (
    <div className="space-y-4">
      <Card title="Need help now?" tint="var(--health)">
        <SupportLines />
      </Card>
      {editing ? (
        <Editor
          initial={plan}
          onCancel={() => setEditing(false)}
          onSave={async (p) => {
            await vault.put(SAFETY_PLAN, 'me', p);
            setPlan(p);
            setEditing(false);
          }}
        />
      ) : empty ? (
        <Card title="My crisis plan" tint="var(--health)">
          <p className="text-sm text-ink-2">
            A crisis plan is something you write while you're feeling OK, so it's ready when things get hard. It's worth filling in with
            your therapist or someone you trust. It stays encrypted on this device.
          </p>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="press mt-3 w-full rounded-full bg-ink py-2.5 font-semibold text-bg"
          >
            Write my plan
          </button>
        </Card>
      ) : (
        <>
          <PlanView plan={plan} />
          <button type="button" onClick={() => setEditing(true)} className="w-full text-center text-sm text-ink-2 underline">
            Edit my plan
          </button>
        </>
      )}
      <Card title="Slow your breathing" tint="var(--health)">
        <BoxBreathing />
      </Card>
      <Card title="Ground yourself" tint="var(--health)">
        <Grounding />
      </Card>
    </div>
  );
}
