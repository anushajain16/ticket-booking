import { useRef, useState } from 'react'
import { CalendarDays, MapPin, Minus, Plus } from 'lucide-react'
import Modal from './Modal.jsx'
import { Spinner } from './Spinner.jsx'
import { bookEvent } from '../api/events.js'
import { getErrorMessage, getStatus } from '../api/errors.js'
import { availability, eventImage } from '../lib/events.js'
import { formatDateTime, formatMoney, plural } from '../lib/format.js'
import { useToast } from '../context/ToastContext.jsx'

// Work in whole cents so 49.99 x 3 never shows as 149.97000000000003.
const totalFor = (price, qty) => (Math.round(Number(price) * 100) * qty) / 100

/**
 * Pick a ticket count (1 to seats left) and book. The client limits mirror the
 * server's rules, but the server has the final say: a 409 (not enough seats,
 * event started) is shown in the dialog and the event list is refreshed.
 */
export default function BookModal({ event, now, onClose, onBooked }) {
  const toast = useToast()
  const inputRef = useRef(null)
  const [raw, setRaw] = useState('1')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const status = availability(event, now)
  const max = Math.max(event.seats_available, 0)
  const qty = Number(raw)
  const valid = raw !== '' && Number.isInteger(qty) && qty >= 1 && qty <= max
  const step = (delta) => setRaw(String(Math.min(Math.max((valid ? qty : 1) + delta, 1), max)))

  async function submit(e) {
    e.preventDefault()
    if (!status.canBook) return
    if (!valid) {
      setError(`Choose between 1 and ${max} tickets.`)
      inputRef.current?.focus()
      return
    }
    setBusy(true)
    setError('')
    try {
      await bookEvent(event.id, qty)
      toast.success(`Booked ${plural(qty, 'ticket')} for ${event.name}.`, { label: 'View booking', to: '/bookings' })
      onBooked()
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
      if (getStatus(err) === 409) onBooked() // seats or start time changed, so refresh the list
      setBusy(false)
    }
  }

  return (
    <Modal title={event.name} onClose={onClose} dismissible={!busy}>
      <img src={eventImage(event)} alt="" decoding="async" className="mb-5 aspect-[16/7] w-full rounded-3xl bg-sand object-cover" />
      <ul className="mb-6 grid gap-2 text-[15px] text-ink-2">
        <li className="flex items-start gap-2"><CalendarDays size={18} aria-hidden="true" className="mt-0.5 flex-none" /> <span className="font-semibold text-signal-ink">{formatDateTime(event.starts_at)}</span></li>
        <li className="flex items-start gap-2"><MapPin size={18} aria-hidden="true" className="mt-0.5 flex-none" /> <span className="[overflow-wrap:anywhere]">{event.venue}</span></li>
      </ul>

      <form onSubmit={submit} noValidate className="grid gap-5">
        <div>
          <label htmlFor="tickets" className="text-sm font-semibold">Tickets</label>
          <div className="mt-1.5 flex items-center gap-2 rounded-full bg-sand p-1.5">
            <button type="button" onClick={() => step(-1)} disabled={!status.canBook || (valid && qty <= 1)} aria-label="One fewer ticket" className="btn btn-light size-12 min-h-0 !p-0">
              <Minus size={18} aria-hidden="true" />
            </button>
            <input
              ref={inputRef} id="tickets" name="tickets" data-autofocus
              type="number" inputMode="numeric" min={1} max={max} step={1} autoComplete="off"
              value={raw} onChange={(e) => { setRaw(e.target.value); setError('') }}
              disabled={!status.canBook}
              aria-invalid={!valid && raw !== '' ? 'true' : undefined}
              aria-describedby="tickets-hint"
              className="num min-w-0 flex-1 border-0 bg-transparent text-center font-display text-[32px] font-bold tracking-[-0.03em] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <button type="button" onClick={() => step(1)} disabled={!status.canBook || (valid && qty >= max)} aria-label="One more ticket" className="btn btn-light size-12 min-h-0 !p-0">
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
          <p id="tickets-hint" className="mt-1.5 text-[13px] text-quiet">
            {status.canBook ? `${plural(max, 'seat')} left. Choose 1 to ${max}.` : status.label}
          </p>
        </div>

        <dl className="grid gap-3 rounded-3xl bg-paper p-5 text-[15px]">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-2">Price</dt>
            <dd className="num font-semibold">{valid ? `${qty} × ${formatMoney(event.ticket_price)}` : '–'}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 border-t border-sand-2 pt-3">
            <dt className="font-semibold">Total</dt>
            <dd className="num font-display text-[32px] font-bold leading-none tracking-[-0.035em]" aria-live="polite">
              {valid ? formatMoney(totalFor(event.ticket_price, qty)) : '–'}
            </dd>
          </div>
        </dl>

        {error && <p role="alert" className="rounded-2xl bg-alert-soft px-4 py-3.5 font-semibold text-alert">{error}</p>}

        <button type="submit" disabled={busy || !status.canBook} className="btn btn-ink btn-block min-h-[60px]">
          {busy ? <><Spinner /> Booking…</> : status.canBook ? `Book ${valid ? plural(qty, 'ticket') : 'tickets'}` : status.label}
        </button>
      </form>
    </Modal>
  )
}