import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CircleAlert, Check, X } from 'lucide-react'

const ToastContext = createContext(null)

/** Short, self-dismissing messages. The region is announced politely to screen readers. */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const nextId = useRef(1)

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  const push = useCallback(
    (toast) => {
      const id = nextId.current++
      setToasts((list) => [...list, { id, tone: 'success', ...toast }])
      setTimeout(() => dismiss(id), toast.tone === 'error' ? 7000 : 5000)
    },
    [dismiss],
  )

  const api = useMemo(
    () => ({
      success: (message, action) => push({ tone: 'success', message, action }),
      error: (message) => push({ tone: 'error', message }),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[100] flex flex-col items-center gap-2 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex max-w-[min(32rem,100%)] items-center gap-3 rounded-full py-2.5 pl-3 pr-2 text-[15px] font-semibold [animation:toast-in_.25s_var(--ease-out-expo)] ${
              t.tone === 'error' ? 'bg-alert text-white' : 'bg-black text-white'
            }`}
          >
            <span
              aria-hidden="true"
              className={`grid size-7 flex-none place-items-center rounded-full ${t.tone === 'error' ? 'bg-white/20' : 'bg-good'}`}
            >
              {t.tone === 'error' ? <CircleAlert size={16} /> : <Check size={16} />}
            </span>
            <span className="min-w-0 py-1">{t.message}</span>
            {t.action && (
              <Link
                to={t.action.to}
                onClick={() => dismiss(t.id)}
                className="flex-none rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-black hover:bg-sand"
              >
                {t.action.label}
              </Link>
            )}
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss message"
              className="grid size-9 flex-none place-items-center rounded-full hover:bg-white/15"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}