import { useId } from 'react'

/**
 * Label + control + hint + inline error, wired together for assistive tech.
 * `children` is a render function so the control receives the generated ids.
 */
export default function Field({ label, hint, error, children, className = '' }) {
  const id = useId()
  const describedBy = [error && `${id}-err`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined
  return (
    <div className={`grid content-start gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children({ id, 'aria-invalid': error ? 'true' : undefined, 'aria-describedby': describedBy })}
      {error && (
        <p id={`${id}-err`} className="text-sm font-semibold text-alert">
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-[13px] text-quiet">
          {hint}
        </p>
      )}
    </div>
  )
}