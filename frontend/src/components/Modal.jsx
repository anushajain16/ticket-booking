import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'

/**
 * Built on the native <dialog>: focus is trapped, Escape works, and the page
 * behind is inert for free. Click on the backdrop (the dialog element itself)
 * closes it. Set `dismissible={false}` while a request is running.
 * The first element marked data-autofocus gets focus when it opens.
 */
export default function Modal({ title, description, onClose, dismissible = true, wide = false, children }) {
  const ref = useRef(null)
  const titleId = useId()
  const descId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog.open) dialog.showModal()
    dialog.querySelector('[data-autofocus]')?.focus()
    return () => {
      if (dialog.open) dialog.close()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? 'modal--wide' : ''}`}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onCancel={(e) => {
        e.preventDefault()
        if (dismissible) onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current && dismissible) onClose()
      }}
    >
      <div className="[--input-bg:var(--color-sand)] p-6 sm:p-8">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-[28px] font-bold leading-[1.05] tracking-[-0.03em]">
              {title}
            </h2>
            {description && (
              <p id={descId} className="mt-1.5 text-[15px] text-ink-2">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={!dismissible}
            aria-label="Close"
            className="btn btn-soft -mr-2 -mt-1 size-11 min-h-0 flex-none !p-0"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}