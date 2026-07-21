export default function Panel({ title, count, children, className = '', actions = null }) {
  return (
    <div className={`bg-ink-surface border border-ink-border rounded-xl flex flex-col
                     overflow-hidden min-h-0 ${className}`}>
      {(title || count != null || actions) && (
        <div className="px-4 py-3 border-b border-ink-border flex items-center justify-between gap-2">
          {title && (
            <h3 className="text-xs uppercase tracking-wider font-semibold text-ink-text">
              {title}
            </h3>
          )}
          <div className="flex items-center gap-2">
            {count != null && (
              <span className="text-xs text-ink-muted bg-ink-surface2 px-2 py-0.5 rounded-full">
                {count}
              </span>
            )}
            {actions}
          </div>
        </div>
      )}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {children}
      </div>
    </div>
  );
}
