import { MapPin } from 'lucide-react'
import { eventImage } from '../lib/events.js'
import { dateParts, formatPrice, startsIn } from '../lib/format.js'

/** The one bold moment on the dashboard: the soonest bookable event, its photo behind and its date as the headline. */
export default function NextUp({ event, now, onBook }) {
  const { day, month, weekday, time } = dateParts(event.starts_at)
  return (
    <section
      aria-label="Next up"
      className="on-dark rise group relative isolate flex flex-col justify-between gap-6 overflow-hidden rounded-[32px] bg-black p-6 text-white sm:p-8"
      style={{ '--i': 3 }}
    >
      <img
        src={eventImage(event)} alt="" decoding="async"
        className="event-photo absolute inset-0 -z-10 size-full object-cover opacity-55 group-hover:scale-105"
      />
      {/* Darkens the photo so white text keeps its contrast. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-black via-black/75 to-black/30" />

      <p className="flex items-center justify-between gap-3 text-[15px] font-semibold text-[#e6e5df]">
        <span>Next up</span>
        <span className="rounded-full bg-black/70 px-3.5 py-1.5 text-signal backdrop-blur-sm">{startsIn(event.starts_at, now)}</span>
      </p>

      <div>
        <p className="font-display text-[clamp(56px,6vw,96px)] font-extrabold leading-[.82] tracking-[-0.065em] text-signal">
          {day} {month}
        </p>
        <p className="mt-2 text-lg font-semibold">{weekday}, {time}</p>
      </div>

      <div className="grid gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-[clamp(24px,2.2vw,32px)] font-bold leading-[1.05] tracking-[-0.035em] [overflow-wrap:anywhere]">{event.name}</h2>
          <p className="mt-1.5 flex items-start gap-1.5 text-[#e6e5df]">
            <MapPin size={18} aria-hidden="true" className="mt-[3px] flex-none" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{event.venue}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="num font-display text-[28px] font-bold tracking-[-0.035em]">
            {formatPrice(event.ticket_price)} <span className="font-sans text-sm font-medium text-[#d8d7d1]">per ticket</span>
          </p>
          <button type="button" onClick={() => onBook(event)} className="btn btn-signal">Book seats</button>
        </div>
      </div>
    </section>
  )
}
