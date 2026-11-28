import { useState } from 'react';
import { Copy, ExternalLink, Sparkles, X } from 'lucide-react';
import { useVault } from '../core/session';
import type { Vault } from '../lib/vault';

const claudeUrl = (q: string) => `https://claude.ai/new?q=${encodeURIComponent(q)}`;

/**
 * Free coaching: builds a message from your data, lets you edit it, then opens a new Claude chat
 * with it filled in. Nothing leaves the device until you tap "Open in Claude".
 */
export function AskClaude({ label, build, tint = 'var(--ember)' }: { label: string; build(v: Vault): Promise<string>; tint?: string }) {
  const vault = useVault();
  const [text, setText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (text === null)
    return (
      <button
        type="button"
        onClick={async () => setText(await build(vault))}
        className="flex w-full items-center gap-3 rounded-3xl bg-surface p-4 text-left ring-1 ring-white/[0.04] active:opacity-80"
      >
        <span
          className="grid size-10 shrink-0 place-items-center rounded-full"
          style={{ background: `color-mix(in srgb, ${tint} 18%, transparent)`, color: tint }}
        >
          <Sparkles className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{label}</span>
          <span className="block text-xs text-ink-2">Opens a Claude chat with your recent stats filled in</span>
        </span>
      </button>
    );

  return (
    <section className="rounded-3xl bg-surface p-5 ring-1 ring-white/[0.04]">
      <header className="mb-3 flex items-center justify-between">
        <h2 className="label flex items-center gap-2">
          <Sparkles className="size-3.5" style={{ color: tint }} /> {label}
        </h2>
        <button type="button" aria-label="Close" onClick={() => setText(null)} className="-m-2 p-2 text-ink-2">
          <X className="size-4" />
        </button>
      </header>
      <p className="mb-2 text-xs text-ink-2">
        This is the message Claude will get. Edit it or add a question. Nothing is shared until you tap Open in Claude, and it then goes to
        your Claude account like any chat.
      </p>
      <textarea
        aria-label="Message for Claude"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={10}
        className="w-full rounded-2xl border border-line bg-surface-2 p-3 font-mono text-xs leading-relaxed outline-none focus:border-ember"
      />
      <div className="mt-3 flex gap-2">
        <a
          href={claudeUrl(text)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-[2] items-center justify-center gap-2 rounded-full bg-ink py-3 text-sm font-bold text-bg"
        >
          Open in Claude <ExternalLink className="size-4" />
        </a>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard?.writeText(text).catch(() => {});
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className="flex flex-1 items-center justify-center gap-2 rounded-full border border-line py-3 text-sm font-semibold"
        >
          <Copy className="size-4" /> {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </section>
  );
}
