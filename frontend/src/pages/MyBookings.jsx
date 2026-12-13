import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { TicketX } from 'lucide-react'
import { cancelBooking, fetchMyBookings } from '../api/bookings.js'
import { getErrorMessage, isCancelled } from '../api/errors.js'
import { useToast } from '../context/ToastContext.jsx'
import { plural } from '../lib/format.js'
import BookingRow, { BookingRowSkeleton } from '../components/BookingRow.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import EmptyState, { ErrorBanner } from '../components/EmptyState.jsx'

const TABS = [
  { value: 'all', label: 'All' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'cancelled', label: 'Cancelled' },
]

export default function MyBookings() {
  const toast = useToast()
  const [bookings, setBookings] = useState(null)
  const [error, setError] = useState('')
  const [nonce, setNonce] = useState(0)
  const [tab, setTab] = useState('all')
  const [target, setTarget] = useState(null) // booking pending cancel confirmation
  const [busy, setBusy] = useState(false)
  const [dialogError, setDialogError] = useState('')

  const reload = useCallback(() => setNonce((n) => n + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    fetchMyBookings({ signal: controller.signal })
      .then((data) => { setBookings(data); setError('') })
      .catch((err) => { if (!isCancelled(err)) setError(getErrorMessage(err)) })
    return () => controller.abort()
  }, [nonce])

  async function confirmCancel() {
    setBusy(true)
    setDialogError('')
    try {
      await cancelBooking(target.id)
      toast.success(`Booking cancelled. ${plural(target.tickets, 'seat')} returned to ${target.event.name}.`)
      setTarget(null)
      reload()
    } catch (err) {
      // e.g. 409: already cancelled, or the event has started. Refresh so can_cancel is up to date.
      setDialogError(getErrorMessage(err))
      reload()
    } finally {
      setBusy(false)
    }
  }

  const counts = {
    all: bookings?.length ?? 0,
    confirmed: bookings?.filter((b) => b.status === 'confirmed').length ?? 0,
    cancelled: bookings?.filter((b) => b.status === 'cancelled').length ?? 0,
  }
  const visible = bookings?.filter((b) => tab === 'all' || b.status === tab) ?? []

  return (
    <div className="frame">
      <header className="pb-8 pt-4 sm:pt-8">
        <h1 className="rise font-display text-[clamp(44px,6vw,84px)] font-extrabold leading-[.9] tracking-[-0.058em]">My bookings</h1>
        <p className="rise mt-4 max-w-[48ch] text-lg text-ink-2" style={{ '--i': 1 }}>
          Your tickets, newest first. You can cancel any confirmed booking until its event starts.
        </p>
      </header>

      {bookings && bookings.length > 0 && (
        <div role="group" aria-label="Filter bookings by status" className="mb-6 flex flex-wrap gap-2">
          {TABS.map(({ value, label }) => (
            <button
              key={value} type="button" aria-pressed={tab === value} onClick={() => setTab(value)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-sand px-[18px] text-sm font-semibold transition-colors hover:bg-sand-2 aria-pressed:bg-black aria-pressed:text-white"
            >
              {label} <span className="num opacity-70">{counts[value]}</span>
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-3" aria-busy={bookings === null && !error}>
        {error && <ErrorBanner onRetry={reload}>{error}</ErrorBanner>}
        {bookings === null && !error && Array.from({ length: 3 }, (_, i) => <BookingRowSkeleton key={i} />)}
        {bookings && bookings.length === 0 && (
          <EmptyState icon={TicketX} title="No bookings yet" action={<Link to="/" className="btn btn-ink">Find an event</Link>}>
            When you book an event it will show up here, and you can cancel until it starts.
          </EmptyState>
        )}
        {bookings && bookings.length > 0 && visible.length === 0 && (
          <EmptyState icon={TicketX} title={`No ${tab} bookings`} action={<button type="button" onClick={() => setTab('all')} className="btn btn-ink">Show all bookings</button>} />
        )}
        {visible.map((booking, i) => (
          <div key={booking.id} className="rise grid" style={{ '--i': Math.min(i, 8) }}>
            <BookingRow booking={booking} onCancel={(b) => { setDialogError(''); setTarget(b) }} />
          </div>
        ))}
      </div>

      {target && (
        <ConfirmDialog
          title="Cancel this booking?"
          message={`${plural(target.tickets, 'ticket')} for ${target.event.name}. The seats go back on sale straight away.`}
          confirmLabel="Cancel booking" busyLabel="Cancelling…" cancelLabel="Keep booking"
          busy={busy} error={dialogError} onConfirm={confirmCancel} onClose={() => setTarget(null)}
        />
      )}
    </div>
  )
}