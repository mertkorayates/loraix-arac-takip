export default function StatCard({ label, value, sub, accent = 'brand' }) {
  const accents = {
    brand:  'before:bg-brand-accent',
    ok:     'before:bg-signal-ok',
    warn:   'before:bg-signal-warn',
    bad:    'before:bg-signal-bad',
    info:   'before:bg-signal-info',
  };
  const valueColor = {
    brand: 'text-ink-text',
    ok:    'text-signal-ok',
    warn:  'text-signal-warn',
    bad:   'text-signal-bad',
    info:  'text-signal-info',
  };
  return (
    <div className={`relative bg-ink-surface border border-ink-border rounded-xl p-5 overflow-hidden
                     before:content-[''] before:absolute before:left-0 before:top-0 before:bottom-0
                     before:w-[3px] ${accents[accent] || accents.brand}`}>
      <div className="text-[11px] uppercase tracking-wider text-ink-muted font-medium">
        {label}
      </div>
      <div className={`text-2xl font-semibold mt-1.5 ${valueColor[accent] || ''}`}>
        {value}
      </div>
      {sub && <div className="text-xs text-ink-muted mt-1">{sub}</div>}
    </div>
  );
}
