import { useMemo, useState } from 'react'
import { CalendarX, Pencil, Plus, Trash2 } from 'lucide-react'
import { deleteEvent } from '../api/events.js'
import { getErrorMessage } from '../api/errors.js'
import { useEvents } from '../hooks/useEvents.js'
import { useToast } from '../context/ToastContext.jsx'
import { categoryMeta, eventImage } from '../lib/events.js'
import { formatShortDateTime, plural, formatPrice } from '../lib/format.js'
import Chip from '../components/Chip.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import AddSeatsModal from '../components/AddSeatsModal.jsx'
import EventForm from '../components/EventForm.jsx'
import EmptyState, { ErrorBanner } from '../components/EmptyState.jsx'

const NO_FILTERS = {}

function SeatsCell({ event }) {
  return event.seats_available === 0
    ? <Chip tone="alert">Sold out</Chip>
    : <span className="num font-semibold">{event.seats_available.toLocaleString()}</span>
}

function Actions({ event, onAddSeats, onEdit, onDelete }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => onAddSeats(event)} className="btn btn-sm btn-soft"><Plus size={16} aria-hidden="true" /> Add seats</button>
      <button type="button" onClick={() => onEdit(event)} className="btn btn-sm btn-soft" aria-label={`Edit ${event.name}`}><Pencil size={16} aria-hidden="true" /> Edit</button>
      <button type="button" onClick={() => onDelete(event)} className="btn btn-sm btn-soft size-11 !px-0 text-alert" aria-label={`Delete ${event.name}`}><Trash2 size={18} aria-hidden="true" /></button>
    </div>
  )
}

export default function AdminEvents() {
  const toast = useToast()
  const { events, loading, error, reload } = useEvents(NO_FILTERS)
  const [form, setForm] = useState(null) // null | { event?: EventOut }
  const [seatsFor, setSeatsFor] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const figures = useMemo(() => ({
    events: events?.length ?? 0,
    seats: events?.reduce((sum, e) => sum + e.seats_available, 0) ?? 0,
    soldOut: events?.filter((e) => e.seats_available === 0).length ?? 0,
  }), [events])

  async function confirmDelete() {
    setBusy(true)
    setDeleteError('')
    try {
      await deleteEvent(deleting.id)
      toast.success(`Deleted ${deleting.name}.`)
      setDeleting(null)
      reload()
    } catch (err) {
      setDeleteError(getErrorMessage(err)) // e.g. 409: the event has bookings and can't be deleted
    } finally {
      setBusy(false)
    }
  }

  const actions = { onAddSeats: setSeatsFor, onEdit: (event) => setForm({ event }), onDelete: (e) => { setDeleteError(''); setDeleting(e) } }

  return (
    <div className="frame">
      <header className="flex flex-wrap items-end justify-between gap-6 pb-8 pt-4 sm:pt-8">
        <div>
          <h1 className="rise font-display text-[clamp(44px,6vw,84px)] font-extrabold leading-[.9] tracking-[-0.058em]">Manage events</h1>
          <p className="rise mt-4 max-w-[52ch] text-lg text-ink-2" style={{ '--i': 1 }}>
            Upcoming events only. Events that have started are not listed here.
          </p>
        </div>
        <button type="button" onClick={() => setForm({})} className="btn btn-ink"><Plus size={18} aria-hidden="true" /> New event</button>
      </header>

      <dl className="mb-8 grid grid-cols-3 gap-4 border-y border-line py-6">
        {[['Upcoming events', figures.events], ['Seats on sale', figures.seats], ['Sold out', figures.soldOut]].map(([label, value]) => (
          <div key={label}>
            <dd className="num font-display text-[clamp(32px,5vw,64px)] font-extrabold leading-none tracking-[-0.055em]">{value.toLocaleString()}</dd>
            <dt className="mt-1.5 text-sm text-quiet">{label}</dt>
          </div>
        ))}
      </dl>

      <div className="grid gap-4" aria-busy={loading}>
        {error && <ErrorBanner onRetry={reload}>{error}</ErrorBanner>}
        {events === null && !error && <div className="skeleton h-64 rounded-[28px]" aria-hidden="true" />}
        {events && events.length === 0 && (
          <EmptyState icon={CalendarX} title="No upcoming events" action={<button type="button" onClick={() => setForm({})} className="btn btn-ink"><Plus size={18} aria-hidden="true" /> New event</button>}>
            Create an event and it will appear on the dashboard straight away.
          </EmptyState>
        )}

        {events && events.length > 0 && (
          <>
            {/* wide screens: a table */}
            <div className={`hidden overflow-x-auto rounded-[28px] bg-paper p-2 md:block ${loading ? 'opacity-60' : ''}`}>
              <table className="w-full min-w-[860px] text-left text-[15px]">
                <caption className="visually-hidden">Upcoming events</caption>
                <thead>
                  <tr className="text-[13px] text-quiet">
                    {['Event', 'Starts', 'Venue', 'Price', 'Seats', 'Actions'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {events.map((event, i) => {
                    const category = categoryMeta(event.category)
                    return (
                      <tr key={event.id} className="rise border-t border-line align-middle transition-colors hover:bg-sand/70" style={{ '--i': Math.min(i, 8) }}>
                        <th scope="row" className="max-w-[26rem] px-4 py-4 font-normal">
                          <span className="flex items-center gap-4">
                            <img src={eventImage(event)} alt="" loading="lazy" decoding="async" className="aspect-[4/3] w-16 flex-none rounded-xl bg-sand object-cover" />
                            <span className="min-w-0">
                              <span className="block font-display text-lg font-bold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere]">{event.name}</span>
                              <span className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-quiet">
                                <span className="num">{event.code}</span>
                                <Chip icon={category.icon} tone="quiet">{category.label}</Chip>
                              </span>
                            </span>
                          </span>
                        </th>
                        <td className="num whitespace-nowrap px-4 py-4 font-semibold text-signal-ink">{formatShortDateTime(event.starts_at)}</td>
                        <td className="max-w-[16rem] px-4 py-4 text-ink-2 [overflow-wrap:anywhere]">{event.venue}</td>
                        <td className="num px-4 py-4 font-semibold">{formatPrice(event.ticket_price)}</td>
                        <td className="px-4 py-4"><SeatsCell event={event} /></td>
                        <td className="px-4 py-4"><Actions event={event} {...actions} /></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* phones: stacked cards */}
            <ul className={`grid list-none gap-3 md:hidden ${loading ? 'opacity-60' : ''}`}>
              {events.map((event, i) => {
                const category = categoryMeta(event.category)
                return (
                  <li key={event.id} className="rise grid gap-4 overflow-hidden rounded-[28px] bg-sand p-5" style={{ '--i': Math.min(i, 8) }}>
                    <img src={eventImage(event)} alt="" loading="lazy" decoding="async" className="-mx-5 -mt-5 aspect-[16/7] w-[calc(100%+2.5rem)] max-w-none object-cover" />
                    <div>
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <Chip icon={category.icon} tone="dark">{category.label}</Chip>
                        <span className="num text-[13px] text-quiet">{event.code}</span>
                      </div>
                      <h2 className="font-display text-[22px] font-bold leading-[1.1] tracking-[-0.03em] [overflow-wrap:anywhere]">{event.name}</h2>
                      <p className="num mt-1.5 font-semibold text-signal-ink">{formatShortDateTime(event.starts_at)}</p>
                      <p className="mt-0.5 text-[15px] text-ink-2 [overflow-wrap:anywhere]">{event.venue}</p>
                    </div>
                    <p className="flex items-center justify-between gap-3 border-t-2 border-dashed border-sand-2 pt-4 text-[15px]">
                      <span className="num font-display text-2xl font-bold tracking-[-0.03em]">{formatPrice(event.ticket_price)}</span>
                      {event.seats_available === 0 ? <Chip tone="alert">Sold out</Chip> : <span className="text-ink-2">{plural(event.seats_available, 'seat')} left</span>}
                    </p>
                    <Actions event={event} {...actions} />
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>

      {form && (
        <EventForm
          event={form.event}
          onClose={() => setForm(null)}
          onSaved={(saved, wasEdit) => {
            toast.success(wasEdit ? `Saved changes to ${saved.name}.` : `Created ${saved.name}.`)
            setForm(null)
            reload()
          }}
        />
      )}
      {seatsFor && (
        <AddSeatsModal
          event={seatsFor}
          onClose={() => setSeatsFor(null)}
          onSaved={(updated, n) => {
            toast.success(`Added ${plural(n, 'seat')} to ${updated.name}. ${updated.seats_available.toLocaleString()} now available.`)
            setSeatsFor(null)
            reload()
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete this event?"
          message={`${deleting.name} will be removed for good. Events that already have bookings can’t be deleted.`}
          confirmLabel="Delete event" busyLabel="Deleting…" cancelLabel="Keep event"
          busy={busy} error={deleteError} onConfirm={confirmDelete} onClose={() => setDeleting(null)}
        />
      )}
    </div>
  )
}