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
      className="mb-5 grid h-9 gap-0.5 rounded-[10px] bg-surface p-0.5 text-[13px]"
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
          className={`truncate rounded-lg px-2 font-medium transition-colors duration-200 ${
            value === t.id ? 'bg-surface-2 text-ink shadow-[0_1px_2px_rgba(0,0,0,0.4)]' : 'text-ink-2 active:text-ink'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
