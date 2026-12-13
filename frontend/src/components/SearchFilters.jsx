import { useEffect, useRef, useState } from 'react'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { CATEGORIES } from '../lib/events.js'
import DatePicker from './DatePicker.jsx'

const DEBOUNCE_MS = 350

/** One white cell of the finder: small label on top, borderless control below. */
function Cell({ label, as: Tag = 'label', labelId, className = '', children }) {
  return (
    <Tag className={`grid min-w-0 content-center gap-0.5 rounded-3xl bg-white px-5 py-3 focus-within:outline-2 focus-within:outline-offset-[-2px] focus-within:outline-black ${className}`}>
      <span id={labelId} className="text-[13px] font-semibold text-quiet">{label}</span>
      {children}
    </Tag>
  )
}
const bare = 'w-full min-h-[32px] min-w-0 border-0 bg-transparent p-0 text-[17px] font-semibold focus-visible:outline-none placeholder:font-normal placeholder:text-[#8a8880]'

/**
 * Filters live in the URL (the parent owns them), so a filtered view can be
 * shared or bookmarked. Text and price inputs are debounced; selects apply at once.
 */
export default function SearchFilters({ filters, activeCount, onChange, onClear }) {
  const [text, setText] = useState({ q: filters.q, venue: filters.venue, min_price: filters.min_price, max_price: filters.max_price })
  const [open, setOpen] = useState(false)
  const timers = useRef({})

  // Keep inputs in step when the URL changes from outside (back button, clear).
  // A field is left alone while the URL still holds what was typed, so a trailing space
  // (the URL stores the trimmed value) is not stripped mid-typing.
  const urlSignature = [filters.q, filters.venue, filters.min_price, filters.max_price].join('\u0000')
  const [seenSignature, setSeenSignature] = useState(urlSignature)
  if (urlSignature !== seenSignature) {
    setSeenSignature(urlSignature)
    setText((t) => ({
      q: filters.q === t.q.trim() ? t.q : filters.q,
      venue: filters.venue === t.venue.trim() ? t.venue : filters.venue,
      min_price: filters.min_price === t.min_price.trim() ? t.min_price : filters.min_price,
      max_price: filters.max_price === t.max_price.trim() ? t.max_price : filters.max_price,
    }))
  }

  useEffect(() => {
    const pending = timers.current
    return () => Object.values(pending).forEach(clearTimeout)
  }, [])

  function typeInto(name) {
    return (e) => {
      const value = e.target.value
      setText((t) => ({ ...t, [name]: value }))
      clearTimeout(timers.current[name])
      timers.current[name] = setTimeout(() => onChange({ [name]: value.trim() }), DEBOUNCE_MS)
    }
  }

  function clearAll() {
    Object.values(timers.current).forEach(clearTimeout)
    setText({ q: '', venue: '', min_price: '', max_price: '' })
    onClear()
  }

  return (
    <section aria-label="Search and filters" className="grid gap-4">
      <div className="grid gap-1.5 rounded-[30px] bg-sand p-1.5">
        <div className="flex gap-1.5">
          <Cell label="Search events" className="flex-1">
            <span className="flex items-center gap-2.5">
              <Search size={18} aria-hidden="true" className="flex-none text-quiet" />
              <input
                type="search" name="q" autoComplete="off" spellCheck={false}
                placeholder="Event name…" value={text.q} onChange={typeInto('q')} className={bare}
              />
            </span>
          </Cell>
          <button
            type="button" onClick={() => setOpen((v) => !v)}
            aria-expanded={open} aria-controls="more-filters"
            className="btn btn-light relative min-h-0 w-[72px] flex-none rounded-3xl !px-0 lg:hidden"
            aria-label={activeCount ? `More filters, ${activeCount} active` : 'More filters'}
          >
            <SlidersHorizontal size={20} aria-hidden="true" />
            {activeCount > 0 && (
              <span aria-hidden="true" className="absolute right-3 top-3 grid size-5 place-items-center rounded-full bg-black text-[11px] text-white">{activeCount}</span>
            )}
          </button>
        </div>

        <div id="more-filters" className={`${open ? 'grid' : 'hidden'} grid-cols-2 gap-1.5 lg:grid lg:grid-cols-[1.3fr_1fr_1fr_1fr_1fr]`}>
          <Cell label="Venue" className="col-span-2 lg:col-span-1">
            <input type="text" name="venue" autoComplete="off" placeholder="Any venue…" value={text.venue} onChange={typeInto('venue')} className={bare} />
          </Cell>
          <Cell label="Min price">
            <input type="number" name="min_price" inputMode="decimal" min="0" step="any" autoComplete="off" placeholder="0…" value={text.min_price} onChange={typeInto('min_price')} className={`${bare} num`} />
          </Cell>
          <Cell label="Max price">
            <input type="number" name="max_price" inputMode="decimal" min="0" step="any" autoComplete="off" placeholder="No limit…" value={text.max_price} onChange={typeInto('max_price')} className={`${bare} num`} />
          </Cell>
          {/* A <div>, not a <label>: clicks inside the calendar would otherwise re-click the field. */}
          <Cell as="div" label="From date" labelId="filter-from-label">
            <DatePicker
              aria-labelledby="filter-from-label" placeholder="Any day" clearable
              value={filters.date_from} max={filters.date_to || undefined}
              rangeStart={filters.date_from} rangeEnd={filters.date_to}
              onChange={(date_from) => onChange({ date_from })} className="min-h-[32px] text-[17px] font-semibold"
            />
          </Cell>
          <Cell as="div" label="To date" labelId="filter-to-label">
            <DatePicker
              aria-labelledby="filter-to-label" placeholder="Any day" clearable
              value={filters.date_to} min={filters.date_from || undefined}
              rangeStart={filters.date_from} rangeEnd={filters.date_to}
              onChange={(date_to) => onChange({ date_to })} className="min-h-[32px] text-[17px] font-semibold"
            />
          </Cell>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
          <button
            type="button" aria-pressed={!filters.category} onClick={() => onChange({ category: '' })}
            className="inline-flex min-h-11 items-center rounded-full bg-sand px-[18px] text-sm font-semibold transition-colors hover:bg-sand-2 aria-pressed:bg-black aria-pressed:text-white"
          >
            All
          </button>
          {CATEGORIES.map(({ value, label, icon: Icon }) => (
            <button
              key={value} type="button" aria-pressed={filters.category === value}
              onClick={() => onChange({ category: filters.category === value ? '' : value })}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-sand px-[18px] text-sm font-semibold transition-colors hover:bg-sand-2 aria-pressed:bg-black aria-pressed:text-white"
            >
              <Icon size={16} aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
        {activeCount > 0 && (
          <button type="button" onClick={clearAll} className="btn btn-sm btn-soft ml-auto">
            <X size={16} aria-hidden="true" /> Clear filters
          </button>
        )}
      </div>
    </section>
  )
}