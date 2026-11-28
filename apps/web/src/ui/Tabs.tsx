/** Segmented control used at the top of each module. Fixed height so switching never shifts the page. */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: readonly { id: T; label: string }[];
  value: T;
  onChange(id: T): void;
}) {
  return (
    <div
      role="tablist"
      className="mb-5 grid h-10 gap-1 rounded-full bg-surface p-1 text-[13px]"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          onClick={() => {
            if (t.id === value) return;
            onChange(t.id);
            window.scrollTo({ top: 0 });
          }}
          className={`truncate rounded-full px-2 font-semibold tracking-wide transition-colors ${
            value === t.id ? 'bg-ink text-bg' : 'text-ink-2 active:text-ink'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
