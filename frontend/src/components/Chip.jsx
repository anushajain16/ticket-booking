const TONES = {
  neutral: 'bg-white text-ink',
  good: 'bg-good-soft text-good',
  warn: 'bg-warn-soft text-warn',
  alert: 'bg-alert-soft text-alert',
  dark: 'bg-black text-white',
  quiet: 'bg-sand-2 text-ink-2',
}

/** Small status pill. Colour is never the only signal: every chip carries text. */
export default function Chip({ tone = 'neutral', icon: Icon, children, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold leading-none ${TONES[tone]} ${className}`}>
      {Icon && <Icon size={14} aria-hidden="true" />}
      {children}
    </span>
  )
}