import { useState } from 'react';
import { useVault } from '../../core/session';
import { Card } from '../../ui/Card';
import { fetchBody } from '../health/whoop';
import { saveProfile } from './store';
import type { Goal, Profile } from './targets';

const input = 'w-full rounded-xl border border-line bg-surface-2 px-3 py-2 outline-none focus:border-food';
const GOALS: { id: Goal; label: string; hint: string }[] = [
  { id: 'cut', label: 'Lose fat', hint: '15% under your burn' },
  { id: 'recomp', label: 'Lose fat, build muscle', hint: '10% under, high protein' },
  { id: 'maintain', label: 'Maintain', hint: 'Match your burn' },
  { id: 'bulk', label: 'Build muscle', hint: '10% over your burn' },
];

export function ProfileForm({ initial, onSaved, onCancel }: { initial?: Profile; onSaved: (p: Profile) => void; onCancel?: () => void }) {
  const vault = useVault();
  const [p, setP] = useState({
    sex: initial?.sex ?? 'male',
    age: String(initial?.age ?? ''),
    heightCm: String(initial?.heightCm ?? ''),
    weightKg: String(initial?.weightKg ?? ''),
    goal: initial?.goal ?? ('maintain' as Goal),
    notes: initial?.notes ?? '',
  });
  const [msg, setMsg] = useState('');
  const valid = Number(p.age) > 10 && Number(p.heightCm) > 100 && Number(p.weightKg) > 30;

  return (
    <Card title={initial ? 'Your nutrition profile' : 'Set up nutrition'} tint="var(--food)">
      <div className="space-y-3 text-sm">
        {!initial && <p className="text-ink-2">A few details so your targets fit you. Everything stays encrypted on this device.</p>}
        <div className="grid grid-cols-2 gap-1.5">
          {GOALS.map((g) => (
            <button
              key={g.id}
              onClick={() => setP({ ...p, goal: g.id })}
              className={`rounded-xl border px-2 py-2 text-center ${p.goal === g.id ? 'border-food bg-food/15' : 'border-line'}`}
            >
              <div className="font-semibold">{g.label}</div>
              <div className="text-[11px] text-ink-2">{g.hint}</div>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label>
            Sex
            <select className={`${input} mt-1`} value={p.sex} onChange={(e) => setP({ ...p, sex: e.target.value as 'male' | 'female' })}>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </label>
          <label>
            Age
            <input className={`${input} mt-1`} inputMode="numeric" value={p.age} onChange={(e) => setP({ ...p, age: e.target.value })} />
          </label>
          <label>
            Height (cm)
            <input
              className={`${input} mt-1`}
              inputMode="decimal"
              value={p.heightCm}
              onChange={(e) => setP({ ...p, heightCm: e.target.value })}
            />
          </label>
          <label>
            Weight (kg)
            <input
              className={`${input} mt-1`}
              inputMode="decimal"
              value={p.weightKg}
              onChange={(e) => setP({ ...p, weightKg: e.target.value })}
            />
          </label>
        </div>
        <button
          className="text-xs text-food underline"
          onClick={async () => {
            try {
              const b = await fetchBody(vault);
              if (!b) return setMsg('Connect WHOOP on the Health screen first.');
              setP({ ...p, heightCm: String(b.heightCm), weightKg: String(b.weightKg) });
              setMsg('Filled in from WHOOP.');
            } catch {
              setMsg("Couldn't reach WHOOP right now.");
            }
          }}
        >
          Fill height and weight from WHOOP
        </button>
        {msg && <p className="text-xs text-ink-2">{msg}</p>}
        <label className="block">
          Allergies or dietary needs
          <input
            className={`${input} mt-1`}
            placeholder="e.g. no nuts, vegetarian"
            value={p.notes}
            onChange={(e) => setP({ ...p, notes: e.target.value })}
          />
        </label>
        <div className="flex gap-2">
          {onCancel && (
            <button onClick={onCancel} className="flex-1 rounded-xl border border-line py-2.5">
              Cancel
            </button>
          )}
          <button
            disabled={!valid}
            onClick={async () => {
              const profile: Profile = {
                sex: p.sex,
                age: Number(p.age),
                heightCm: Number(p.heightCm),
                weightKg: Number(p.weightKg),
                goal: p.goal,
                notes: p.notes.trim() || undefined,
              };
              await saveProfile(vault, profile);
              onSaved(profile);
            }}
            className="press flex-[2] rounded-full bg-ink py-2.5 font-semibold text-bg disabled:opacity-50"
          >
            Save
          </button>
        </div>
      </div>
    </Card>
  );
}
