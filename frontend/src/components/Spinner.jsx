import { Loader2 } from 'lucide-react'

export function Spinner({ size = 18, className = '' }) {
  return <Loader2 size={size} aria-hidden="true" className={`spin ${className}`} />
}

export function FullPageSpinner({ label = 'Loading…' }) {
  return (
    <div role="status" className="grid min-h-svh place-items-center">
      <span className="flex items-center gap-3 font-semibold text-quiet">
        <Spinner size={22} /> {label}
      </span>
    </div>
  )
}