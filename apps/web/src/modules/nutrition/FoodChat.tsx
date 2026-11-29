import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Copy, ExternalLink, Refrigerator, Sparkles } from 'lucide-react';
import { useVault } from '../../core/session';
import { foodChatPrompt, foodContext, type FoodContext } from '../../lib/coach';

const FRIDGE = 'nutrition.fridge';
const input = 'w-full rounded-2xl border border-line bg-surface-2 px-3 py-2.5 outline-none focus:border-food';

/** Quick starts. Each fills the question box so it can be tweaked before sending. */
export const PROMPTS: { label: string; ask: string }[] = [
  { label: 'Plan my day', ask: "Plan the rest of today's food so I hit my targets, fitted around my training." },
  { label: "What's in my fridge?", ask: "What can I make right now from what I've got in? Give me 2–3 options that fit what I have left." },
  { label: 'Snack idea', ask: 'Give me 3 high-protein snack ideas that fit what I have left today.' },
  { label: 'Swap a meal', ask: "I was going to have … but I fancy something else. What's a swap that fits my numbers?" },
  { label: 'Before training', ask: 'What should I eat before training today, and when, within what I have left?' },
  { label: 'After training', ask: 'What should I eat after training to recover, within what I have left?' },
  { label: 'Eating out', ask: "I'm eating at … tonight. What should I order to stay on track?" },
  { label: 'Plan tomorrow', ask: 'Plan my meals for tomorrow around my training, with a short shopping list.' },
];

/** Ask about food the way you would in a nutrition app's chat, answered free in your Claude account. */
export function FoodChat() {
  const vault = useVault();
  const [ctx, setCtx] = useState<FoodContext | null>(null);
  const [ask, setAsk] = useState('');
  const [fridge, setFridge] = useState('');
  const [preview, setPreview] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    Promise.all([foodContext(vault), vault.get<string>(FRIDGE, 'text')]).then(([c, saved]) => {
      setCtx(c);
      setFridge(saved ?? c.stock.join(', '));
    });
  }, [vault]);

  const message = useMemo(() => (ctx ? foodChatPrompt(ctx, ask, fridge) : ''), [ctx, ask, fridge]);
  if (!ctx) return <p className="text-sm text-ink-2">Loading…</p>;

  const t = ctx.targets;
  const left = t && [
    ['kcal', t.kcal - ctx.eaten.kcal, ''],
    ['Protein', t.protein - ctx.eaten.protein, 'g'],
    ['Carbs', t.carbs - ctx.eaten.carbs, 'g'],
    ['Fat', t.fat - ctx.eaten.fat, 'g'],
  ] as const;
  const saveFridge = (s: string) => vault.put(FRIDGE, 'text', s).catch(() => {});

  return (
    <div className="space-y-4">
      <section className="panel p-4">
        <h2 className="label mb-2.5">Left today</h2>
        {left ? (
          <div className="grid grid-cols-4 gap-2 text-center">
            {left.map(([l, v, u]) => (
              <div key={l} className="rounded-xl bg-surface-2 py-2">
                <div className={`num text-[17px] font-semibold ${v < 0 ? 'text-danger' : ''}`}>
                  {Math.round(v)}
                  <span className="text-[11px] font-normal text-ink-2">{u}</span>
                </div>
                <div className="text-[11px] text-ink-2">{l}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-ink-2">Set up your goal on the Log tab so answers fit your targets.</p>
        )}
        <p className="mt-2.5 text-[13px] text-ink-2">
          {ctx.training.length ? `Training: ${ctx.training.join(' · ')}` : 'No club training today.'}
          {ctx.recovery != null && ` Recovery ${ctx.recovery}%.`}
        </p>
      </section>

      <section className="panel space-y-3 p-4">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <Sparkles className="size-4 text-food" /> Ask about food
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {PROMPTS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setAsk(p.ask)}
              className={`press rounded-full border px-3 py-1.5 text-[13px] ${
                ask === p.ask ? 'border-food bg-food/15 font-medium text-ink' : 'border-line text-ink-2'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <textarea
          aria-label="Your question"
          rows={3}
          className={`${input} text-[15px] leading-snug`}
          placeholder="Ask anything: meal ideas, swaps, what to cook tonight…"
          value={ask}
          onChange={(e) => setAsk(e.target.value)}
        />
        <div>
          <div className="mb-1 flex items-center justify-between">
            <label htmlFor="fridge" className="label flex items-center gap-1.5">
              <Refrigerator className="size-3.5" /> What's in
            </label>
            {ctx.stock.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const s = ctx.stock.join(', ');
                  setFridge(s);
                  saveFridge(s);
                }}
                className="text-xs text-ink-2 underline"
              >
                Fill from pantry
              </button>
            )}
          </div>
          <textarea
            id="fridge"
            rows={2}
            className={`${input} text-[15px] leading-snug`}
            placeholder="eggs, half a pack of spinach, leftover rice, feta…"
            value={fridge}
            onChange={(e) => setFridge(e.target.value)}
            onBlur={() => saveFridge(fridge)}
          />
          {ctx.useSoon.length > 0 && <p className="mt-1 text-xs text-ink-2">Use up soon: {ctx.useSoon.join(', ')} (added for you)</p>}
        </div>

        <div className="flex gap-2">
          <a
            href={`https://claude.ai/new?q=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="press flex flex-[2] items-center justify-center gap-2 rounded-full bg-ink py-3 text-sm font-bold text-bg"
          >
            Ask Claude <ExternalLink className="size-4" />
          </a>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard?.writeText(message).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-full border border-line py-3 text-sm font-semibold"
          >
            <Copy className="size-4" /> {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <button type="button" onClick={() => setPreview(!preview)} className="flex items-center gap-1 text-xs text-ink-2" aria-expanded={preview}>
          <ChevronDown className={`size-3.5 transition-transform ${preview ? 'rotate-180' : ''}`} />
          {preview ? 'Hide' : 'See'} what Claude gets
        </button>
        {preview && (
          <pre className="max-h-64 overflow-y-auto rounded-2xl bg-surface-2 p-3 text-xs leading-relaxed whitespace-pre-wrap text-ink-2">{message}</pre>
        )}
        <p className="text-xs text-ink-2">
          Opens a new chat in your Claude account with your numbers filled in, so it costs nothing extra. Nothing leaves Lyfe until you tap.
        </p>
      </section>

      <p className="px-1 text-xs text-ink-2">
        Got a meal back? Copy its one-line version and paste it into Add food, Type. Lyfe works out each item for you to check.
      </p>
    </div>
  );
}
