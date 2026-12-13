import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CalendarX } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useEvents } from '../hooks/useEvents.js'
import { useNow } from '../hooks/useNow.js'
import { availability } from '../lib/events.js'
import { formatPrice, plural } from '../lib/format.js'
import EventCard, { EventCardSkeleton } from '../components/EventCard.jsx'
import SearchFilters from '../components/SearchFilters.jsx'
import BookModal from '../components/BookModal.jsx'
import NextUp from '../components/NextUp.jsx'
import EmptyState, { ErrorBanner } from '../components/EmptyState.jsx'

// Same names as the API's query parameters, so the URL doubles as the request.
const FILTER_KEYS = ['q', 'venue', 'category', 'min_price', 'max_price', 'date_from', 'date_to']

export default function Dashboard() {
  const { isAdmin } = useAuth()
  const [params, setParams] = useSearchParams()
  const filters = useMemo(
    () => Object.fromEntries(FILTER_KEYS.map((key) => [key, params.get(key) ?? ''])),
    [params],
  )
  const activeCount = FILTER_KEYS.filter((key) => filters[key]).length

  const { events, loading, error, reload } = useEvents(filters)
  const now = useNow()
  const [bookingId, setBookingId] = useState(null)
  // If the event drops out of the list after a refresh (started, deleted), the dialog simply closes.
  const bookingEvent = bookingId ? events?.find((e) => e.id === bookingId) : undefined

  function updateFilters(patch) {
    setBookingId(null)
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      return next
    }, { replace: true })
  }
  const clearFilters = () => {
    setBookingId(null)
    setParams({}, { replace: true })
  }

  const spotlight = activeCount === 0 ? events?.find((e) => availability(e, now).canBook) : null
  const firstLoad = events === null && loading

  // At-a-glance figures under the heading; shown with the spotlight so the left column isn't empty.
  const stats = useMemo(() => {
    if (!events?.length) return null
    return [
      ['Upcoming', events.length.toLocaleString()],
      ['Venues', new Set(events.map((e) => e.venue.trim().toLowerCase())).size.toLocaleString()],
      ['Tickets from', formatPrice(Math.min(...events.map((e) => Number(e.ticket_price))))],
    ]
  }, [events])

  return (
    <div className="frame">
      <header className={`grid gap-8 pb-10 pt-4 sm:pt-8 ${spotlight ? 'lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-stretch lg:gap-[clamp(32px,4vw,64px)]' : ''}`}>
        <div className="flex flex-col justify-between gap-10">
          <div>
            <h1 className="font-display text-[clamp(60px,10vw,156px)] font-extrabold leading-[.85] tracking-[-0.065em]">
              <span className="rise inline-block" style={{ '--i': 0 }}>What’s</span>{' '}
              <span className="rise inline-block text-signal" style={{ '--i': 1 }}>on</span>
            </h1>
            <p className="rise mt-6 max-w-[46ch] text-[clamp(17px,1.5vw,22px)] text-ink-2" style={{ '--i': 2 }} aria-live="polite">
              {events ? `${plural(events.length, 'event')} ${activeCount ? 'match your filters' : 'coming up'}. ` : 'Loading events… '}
              Search, pick a date and choose your seats.
            </p>
          </div>
          {spotlight && stats && (
            <dl className="grid grid-cols-3 gap-4 border-t border-line pt-6">
              {stats.map(([label, value], i) => (
                // dt must come first in a <dl>; flex-col-reverse shows the figure above its label.
                <div key={label} className="rise flex min-w-0 flex-col-reverse gap-1.5" style={{ '--i': 3 + i }}>
                  <dt className="text-sm text-quiet">{label}</dt>
                  <dd className="num truncate font-display text-[clamp(28px,3.4vw,52px)] font-extrabold leading-none tracking-[-0.05em]">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {spotlight && <NextUp event={spotlight} now={now} onBook={(e) => setBookingId(e.id)} />}
      </header>

      <SearchFilters filters={filters} activeCount={activeCount} onChange={updateFilters} onClear={clearFilters} />

      <div className="mt-8 grid gap-4" aria-busy={loading}>
        {error && <ErrorBanner onRetry={reload}>{error}</ErrorBanner>}

        {firstLoad ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => <EventCardSkeleton key={i} />)}
          </div>
        ) : events && events.length > 0 ? (
          <ul className={`grid list-none gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>
            {events.map((event, i) => (
              // Staggered entrance, capped so a long list doesn't wait seconds for its last cards.
              <li key={event.id} className="rise grid" style={{ '--i': Math.min(i, 8) }}>
                <EventCard event={event} now={now} onBook={(e) => setBookingId(e.id)} />
              </li>
            ))}
          </ul>
        ) : events ? (
          activeCount > 0 ? (
            <EmptyState icon={CalendarX} title="No events match" action={<button type="button" onClick={clearFilters} className="btn btn-ink">Clear filters</button>}>
              Try a wider date range, a different category or fewer filters.
            </EmptyState>
          ) : (
            <EmptyState icon={CalendarX} title="No upcoming events yet" action={isAdmin ? <Link to="/admin" className="btn btn-ink">Add an event</Link> : null}>
              {isAdmin ? 'Create the first event and it will show up here.' : 'New events appear here as soon as they are added. Check back soon.'}
            </EmptyState>
          )
        ) : null}
      </div>

      {bookingEvent && (
        <BookModal event={bookingEvent} now={now} onClose={() => setBookingId(null)} onBooked={reload} />
      )}
    </div>
  )
}