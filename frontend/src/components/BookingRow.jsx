import { MapPin } from 'lucide-react'
import Chip from './Chip.jsx'
import { categoryMeta, eventImage } from '../lib/events.js'
import { dateParts, formatMoney, formatPrice, formatShortDateTime, plural } from '../lib/format.js'

/**
 * One booking. The Cancel button depends ONLY on the server's `can_cancel` flag
 * (confirmed AND event not started), so the rules live in one place: the backend.
 */
export default function BookingRow({ booking, onCancel }) {
  const { event } = booking
  const { day, month, weekday, time } = dateParts(event.starts_at)
  const cancelled = booking.status === 'cancelled'
  const category = categoryMeta(event.category)
  const unitPrice = booking.total_price / booking.tickets

  return (
    <article
      aria-label={`${event.name}, ${cancelled ? 'cancelled' : 'confirmed'}`}
      className={`lift grid gap-5 rounded-[28px] p-5 sm:p-6 md:grid-cols-[auto_auto_minmax(0,1fr)_auto] md:items-center md:gap-8 ${cancelled ? 'bg-paper' : 'bg-sand'}`}
    >
      <div className="hidden overflow-hidden rounded-2xl bg-sand-2 md:block">
        <img
          src={eventImage(event)} alt="" loading="lazy" decoding="async"
          className={`event-photo aspect-[4/3] w-36 object-cover ${cancelled ? 'grayscale' : ''}`}
        />
      </div>
      <p className="flex items-end gap-3 md:w-32 md:flex-col md:items-start md:gap-1">
        <span className="visually-hidden">{weekday} {day} {month}, {time}</span>
        <span aria-hidden="true" className={`font-display text-[64px] font-extrabold leading-[.8] tracking-[-0.06em] ${cancelled ? 'text-quiet' : 'text-signal-deep'}`}>{day}</span>
        <span aria-hidden="true" className="grid pb-0.5 leading-tight md:pb-0">
          <span className="text-lg font-bold">{month}</span>
          <span className={`text-[15px] font-semibold ${cancelled ? 'text-quiet' : 'text-signal-ink'}`}>{weekday}, {time}</span>
        </span>
      </p>

      <div className="min-w-0">
        <div className="mb-2 flex flex-wrap gap-2">
          <Chip tone={cancelled ? 'alert' : 'good'}>{cancelled ? 'Cancelled' : 'Confirmed'}</Chip>
          <Chip icon={category.icon} tone="neutral">{category.label}</Chip>
        </div>
        <h3 className="font-display text-2xl font-bold leading-[1.1] tracking-[-0.03em] [overflow-wrap:anywhere]">{event.name}</h3>
        <p className="mt-1.5 flex items-start gap-1.5 text-[15px] text-ink-2">
          <MapPin size={16} aria-hidden="true" className="mt-[3px] flex-none" />
          <span className="min-w-0 [overflow-wrap:anywhere]">{event.venue}</span>
        </p>
        <p className="num mt-1 text-[13px] text-quiet">
          {plural(booking.tickets, 'ticket')} at {formatPrice(unitPrice)}. Booked {formatShortDateTime(booking.booked_at)}.
        </p>
      </div>

      <div className="flex items-center justify-between gap-4 border-t-2 border-dashed border-sand-2 pt-4 md:grid md:justify-items-end md:border-0 md:pt-0">
        <p className="grid leading-tight md:justify-items-end">
          <span className="text-[13px] text-quiet">Total</span>
          <span className={`num font-display text-[28px] font-bold tracking-[-0.035em] ${cancelled ? 'text-quiet line-through' : ''}`}>
            {formatMoney(booking.total_price)}
          </span>
        </p>
        {booking.can_cancel ? (
          <button type="button" onClick={() => onCancel(booking)} className="btn btn-sm btn-light">Cancel booking</button>
        ) : (
          !cancelled && <span className="max-w-[16ch] text-right text-[13px] text-quiet">The event has started, so this can’t be cancelled.</span>
        )}
      </div>
    </article>
  )
}

export function BookingRowSkeleton() {
  return (
    <div className="grid gap-5 rounded-[28px] bg-paper p-6 md:grid-cols-[9rem_8rem_1fr_auto] md:items-center md:gap-8" aria-hidden="true">
      <span className="skeleton hidden aspect-[4/3] w-36 rounded-2xl md:block" />
      <span className="skeleton h-16 w-32 rounded-2xl" />
      <div className="grid gap-2"><span className="skeleton h-6 w-3/5 rounded-lg" /><span className="skeleton h-4 w-2/5 rounded-lg" /></div>
      <span className="skeleton h-11 w-36 rounded-full" />
    </div>
  )
}