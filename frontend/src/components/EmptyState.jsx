/** An empty screen is an invitation to act, so it always carries the next step. */
export default function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="grid justify-items-center gap-3 rounded-[32px] bg-paper px-6 py-16 text-center">
      {Icon && (
        <span className="mb-2 grid size-16 place-items-center rounded-full bg-white">
          <Icon size={28} aria-hidden="true" />
        </span>
      )}
      <h2 className="font-display text-[28px] font-bold leading-[1.05] tracking-[-0.03em]">{title}</h2>
      {children && <p className="max-w-[44ch] text-ink-2">{children}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function ErrorBanner({ children, onRetry }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-alert-soft px-5 py-4 font-semibold text-alert">
      <span className="min-w-0">{children}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn btn-sm btn-light">
          Try again
        </button>
      )}
    </div>
  )
}