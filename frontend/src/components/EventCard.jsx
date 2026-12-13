import { MapPin } from 'lucide-react'
import Chip from './Chip.jsx'
import { availability, categoryMeta, eventImage } from '../lib/events.js'
import { dateParts, formatPrice } from '../lib/format.js'

const STATUS_TONE = { open: 'neutral', low: 'warn', soldout: 'alert', started: 'quiet' }

/**
 * A notched ticket with the event's photo on top. The date is the headline; price and
 * the Book action sit on the stub. Book is disabled with the reason as its label when
 * the event is sold out or has started.
 * The hover lift sits on a wrapper because the ticket's notch mask would clip its shadow.
 */
export default function EventCard({ event, now, onBook }) {
  const { day, month, weekday, time } = dateParts(event.starts_at)
  const status = availability(event, now)
  const category = categoryMeta(event.category)

  return (
    <div className="lift grid">
      <article className="ticket flex flex-col bg-sand" aria-label={event.name}>
        <div className="relative aspect-[16/9] overflow-hidden bg-sand-2">
          <img
            src={eventImage(event)} alt="" loading="lazy" decoding="async"
            className={`event-photo size-full object-cover ${status.canBook ? '' : 'grayscale'}`}
          />
          <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-black/35 via-transparent to-transparent" />
          <div className="absolute inset-x-4 top-4 flex flex-wrap items-center justify-between gap-2">
            <Chip icon={category.icon} tone="dark">{category.label}</Chip>
            <Chip tone={STATUS_TONE[status.state]}>{status.label}</Chip>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-5 p-6 pb-5">
          <p className="flex items-end gap-3.5">
            <span className="visually-hidden">{weekday} {day} {month}, {time}</span>
            <span aria-hidden="true" className="font-display text-[76px] font-extrabold leading-[.8] tracking-[-0.06em] text-signal-deep">
              {day}
            </span>
            <span aria-hidden="true" className="grid pb-0.5 leading-tight">
              <span className="text-lg font-bold">{month}</span>
              <span className="text-[15px] font-semibold text-signal-ink">{weekday}, {time}</span>
            </span>
          </p>

          <div className="min-w-0">
            <h3 className="font-display text-2xl font-bold leading-[1.1] tracking-[-0.03em] [overflow-wrap:anywhere]">{event.name}</h3>
            <p className="mt-2 flex items-start gap-1.5 text-[15px] text-ink-2">
              <MapPin size={16} aria-hidden="true" className="mt-[3px] flex-none" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{event.venue}</span>
            </p>
          </div>
        </div>

        <div className="flex h-[var(--stub)] items-center justify-between gap-3 border-t-2 border-dashed border-sand-2 px-6">
          <p className="grid leading-tight">
            <span className="text-[13px] text-quiet">Per ticket</span>
            <span className="num font-display text-[26px] font-bold tracking-[-0.035em]">{formatPrice(event.ticket_price)}</span>
          </p>
          <button
            type="button"
            disabled={!status.canBook}
            onClick={() => onBook(event)}
            aria-label={status.canBook ? `Book seats for ${event.name}` : `${event.name}: ${status.label}`}
            className="btn btn-ink btn-sm min-w-[104px]"
          >
            {status.canBook ? 'Book' : status.label}
          </button>
        </div>
      </article>
    </div>
  )
}

export function EventCardSkeleton() {
  return (
    <div className="ticket flex flex-col bg-paper" aria-hidden="true">
      <span className="skeleton aspect-[16/9] w-full" />
      <div className="grid flex-1 content-start gap-5 p-6 pb-5">
        <span className="skeleton h-16 w-40 rounded-2xl" />
        <div className="grid gap-2"><span className="skeleton h-6 w-4/5 rounded-lg" /><span className="skeleton h-4 w-3/5 rounded-lg" /></div>
      </div>
      <div className="flex h-[var(--stub)] items-center justify-between border-t-2 border-dashed border-sand-2 px-6">
        <span className="skeleton h-8 w-24 rounded-lg" /><span className="skeleton h-11 w-[104px] rounded-full" />
      </div>
    </div>
  )
}
