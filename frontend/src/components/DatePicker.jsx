import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'

/*
 * Dates are plain local "YYYY-MM-DD" strings, the same format the API's date
 * filters and <input type="date"> use, so they compare correctly as strings.
 */
const pad = (n) => String(n).padStart(2, '0')
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const parse = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const todayISO = () => toISO(new Date())
const addDays = (s, n) => {
  const d = parse(s)
  d.setDate(d.getDate() + n)
  return toISO(d)
}
/** Same day in another month, kept inside that month (31 Jan + 1 month = 28/29 Feb). */
const addMonths = (s, n) => {
  const d = parse(s)
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()))
  return toISO(d)
}
const clamp = (s, min, max) => (min && s < min ? min : max && s > max ? max : s)

// First day of the week for the viewer's locale (Sunday in India and the US, Monday in most of Europe).
const WEEK_START = (() => {
  try {
    const locale = new Intl.Locale(navigator.language)
    const info = locale.getWeekInfo?.() ?? locale.weekInfo
    return (info?.firstDay ?? 1) % 7 // Intl: 1 = Monday ... 7 = Sunday; JS getDay(): 0 = Sunday
  } catch {
    return 1
  }
})()
const monthTitle = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' })
const fullDate = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const shortDate = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const weekdayLongFmt = new Intl.DateTimeFormat(undefined, { weekday: 'long' })
// 1 Jan 2023 was a Sunday, so day i of that week has getDay() === i.
const WEEKDAYS = Array.from({ length: 7 }, (_, i) => {
  const d = new Date(2023, 0, 1 + ((WEEK_START + i) % 7))
  return { short: weekdayFmt.format(d).slice(0, 2), long: weekdayLongFmt.format(d) }
})

/**
 * A button showing the chosen date; clicking it opens a month calendar in a popover.
 * The popover lives in the browser's top layer, so it shows above modal dialogs and
 * is never clipped by a scrolling container. Outside click and Escape close it.
 *
 * Keyboard: arrows move by day/week, PageUp/PageDown by month (Shift: year),
 * Home/End to the start/end of the week, Enter or Space picks.
 *
 * Extra props (id, aria-*) go on the trigger button, so <Field> can label it.
 */
export default function DatePicker({
  value, onChange, min, max, rangeStart, rangeEnd,
  placeholder = 'Pick a date', clearable = false, className = '', ...triggerProps
}) {
  const triggerRef = useRef(null)
  const popRef = useRef(null)
  const gridRef = useRef(null)
  const moveFocusToGrid = useRef(false)
  const wasOpenOnPointerDown = useRef(false)
  const popId = useId()
  const titleId = useId()
  const [open, setOpen] = useState(false)
  const [focused, setFocused] = useState(() => clamp(value || todayISO(), min, max))

  const today = todayISO()
  const view = focused.slice(0, 7) // the month on screen follows the focused day

  // Keep `open` in step when the browser closes the popover (outside click, Escape).
  useEffect(() => {
    const pop = popRef.current
    const onToggle = (e) => {
      if (e.newState !== 'closed') return
      setOpen(false)
      // Escape leaves focus nowhere; hand it back to the field.
      if (pop.contains(document.activeElement) || document.activeElement === document.body) triggerRef.current?.focus()
    }
    pop.addEventListener('toggle', onToggle)
    return () => pop.removeEventListener('toggle', onToggle)
  }, [])

  // Place the popover under the field (or above it if there's no room), and follow on scroll/resize.
  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const t = triggerRef.current.getBoundingClientRect()
      const pop = popRef.current
      const { offsetWidth: w, offsetHeight: h } = pop
      let top = t.bottom + 8
      if (top + h > window.innerHeight - 8 && t.top - h - 8 > 8) top = t.top - h - 8
      pop.style.top = `${Math.max(top, 8)}px`
      pop.style.left = `${Math.min(Math.max(t.left, 8), window.innerWidth - w - 8)}px`
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])

  // Move keyboard focus onto the focused day when opening or navigating with the keyboard.
  useEffect(() => {
    if (open && moveFocusToGrid.current) {
      moveFocusToGrid.current = false
      gridRef.current?.querySelector('[tabindex="0"]')?.focus()
    }
  }, [open, focused])

  function show() {
    setFocused(clamp(value || today, min, max))
    moveFocusToGrid.current = true
    popRef.current.showPopover()
    setOpen(true)
  }
  function hide() {
    if (popRef.current.matches(':popover-open')) popRef.current.hidePopover()
    triggerRef.current?.focus()
  }
  function pick(day) {
    onChange(day)
    hide()
  }

  function onGridKeyDown(e) {
    const dow = (parse(focused).getDay() - WEEK_START + 7) % 7
    const moves = {
      ArrowLeft: () => addDays(focused, -1),
      ArrowRight: () => addDays(focused, 1),
      ArrowUp: () => addDays(focused, -7),
      ArrowDown: () => addDays(focused, 7),
      PageUp: () => addMonths(focused, e.shiftKey ? -12 : -1),
      PageDown: () => addMonths(focused, e.shiftKey ? 12 : 1),
      Home: () => addDays(focused, -dow),
      End: () => addDays(focused, 6 - dow),
    }
    if (!moves[e.key]) return
    e.preventDefault()
    moveFocusToGrid.current = true
    setFocused(clamp(moves[e.key](), min, max))
  }

  // Six full weeks, so the calendar doesn't change height from month to month.
  const first = parse(`${view}-01`)
  const start = addDays(`${view}-01`, -((first.getDay() - WEEK_START + 7) % 7))
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  const weeks = Array.from({ length: 6 }, (_, w) => days.slice(w * 7, w * 7 + 7))
  const outOfBounds = (day) => (min && day < min) || (max && day > max)
  const prevMonthEnd = addDays(`${view}-01`, -1)
  const nextMonthStart = addMonths(`${view}-01`, 1)

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        {...triggerProps}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={popId}
        onPointerDown={() => { wasOpenOnPointerDown.current = open }}
        onClick={() => {
          // The browser already closed it on pointerdown (outside click); don't reopen.
          if (wasOpenOnPointerDown.current) { wasOpenOnPointerDown.current = false; return }
          if (open) hide()
          else show()
        }}
        className={`group flex w-full items-center justify-between gap-3 text-left ${className}`}
      >
        <span className={`num truncate ${value ? '' : 'font-normal text-[#8a8880]'}`}>
          {value ? shortDate.format(parse(value)) : placeholder}
        </span>
        <span
          aria-hidden="true"
          className={`grid size-8 flex-none place-items-center rounded-[10px] transition-colors ${open ? 'bg-black text-white' : 'bg-sand-2 text-signal-ink group-hover:bg-signal-soft'}`}
        >
          <CalendarDays size={17} />
        </span>
      </button>

      <div ref={popRef} id={popId} popover="auto" role="dialog" aria-labelledby={titleId} className="calendar">
        <div className="mb-2 flex items-center justify-between gap-2">
          <button
            type="button" onClick={() => setFocused(clamp(addMonths(focused, -1), min, max))}
            disabled={Boolean(min && prevMonthEnd < min)} aria-label="Previous month"
            className="btn btn-soft size-8 min-h-0 !p-0"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <h2 id={titleId} aria-live="polite" className="font-display text-[17px] font-bold tracking-[-0.03em]">
            {monthTitle.format(first)}
          </h2>
          <button
            type="button" onClick={() => setFocused(clamp(addMonths(focused, 1), min, max))}
            disabled={Boolean(max && nextMonthStart > max)} aria-label="Next month"
            className="btn btn-soft size-8 min-h-0 !p-0"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>

        <table ref={gridRef} onKeyDown={onGridKeyDown} className="w-full border-collapse">
          <thead>
            <tr>
              {WEEKDAYS.map((d) => (
                <th key={d.long} scope="col" abbr={d.long} className="pb-1 text-center text-[11px] font-semibold text-quiet">{d.short}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0]}>
                {week.map((day, col) => {
                  const selected = day === value
                  const inMonth = day.startsWith(view)
                  const disabled = outOfBounds(day)
                  // The chosen range is drawn as one band behind the days, rounded at its ends and at week edges.
                  const band = rangeStart && rangeEnd && rangeStart < rangeEnd && day >= rangeStart && day <= rangeEnd
                  const inRange = band && day !== rangeStart && day !== rangeEnd
                  const isRangeEnd = band && !selected && !inRange
                  const bandClass = band
                    ? `bg-signal-soft ${day === rangeStart || col === 0 ? 'rounded-l-full' : ''} ${day === rangeEnd || col === 6 ? 'rounded-r-full' : ''}`
                    : ''
                  return (
                    <td key={day} className={`p-0 py-0.5 text-center bg-clip-content ${bandClass}`}>
                      <button
                        type="button"
                        tabIndex={day === focused ? 0 : -1}
                        disabled={disabled}
                        aria-pressed={selected}
                        aria-current={day === today ? 'date' : undefined}
                        aria-label={fullDate.format(parse(day))}
                        onClick={() => pick(day)}
                        className={[
                          'num relative mx-auto grid size-8 place-items-center rounded-full text-[13px] transition-[background-color,color,transform] duration-150 active:scale-90',
                          selected
                            ? 'bg-black font-bold text-white'
                            : isRangeEnd
                              ? 'bg-white font-bold text-signal-ink ring-2 ring-signal ring-inset'
                              : inRange
                                ? 'font-semibold text-signal-ink hover:bg-white'
                                : 'font-semibold hover:bg-sand',
                          !inMonth && !selected ? 'font-normal text-[#a9a7a0]' : '',
                          disabled ? 'opacity-35 line-through hover:bg-transparent active:scale-100' : '',
                        ].join(' ')}
                      >
                        {parse(day).getDate()}
                        {day === today && (
                          <span aria-hidden="true" className={`absolute bottom-0.5 size-[3px] rounded-full ${selected ? 'bg-signal' : 'bg-signal-ink'}`} />
                        )}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2">
          <button
            type="button" onClick={() => pick(today)} disabled={Boolean(outOfBounds(today))}
            className="btn btn-sm btn-soft min-h-8 px-3.5 text-[13px]"
          >
            Today
          </button>
          {clearable && value ? (
            <button type="button" onClick={() => pick('')} className="btn btn-sm min-h-8 px-3 text-[13px] bg-transparent text-quiet hover:text-ink">
              Clear
            </button>
          ) : (
            <span className="text-[11px] text-quiet">Arrow keys move, Enter picks</span>
          )}
        </div>
      </div>
    </>
  )
}
