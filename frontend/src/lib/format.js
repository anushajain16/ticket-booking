// The API speaks UTC; the UI speaks the viewer's local time.

const CURRENCY = import.meta.env.VITE_CURRENCY || 'INR'
const PRICE_LOCALE = import.meta.env.VITE_PRICE_LOCALE || 'en-IN'

const priceFormat = new Intl.NumberFormat(PRICE_LOCALE, { style: 'currency', currency: CURRENCY })
const priceFormatWhole = new Intl.NumberFormat(PRICE_LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  maximumFractionDigits: 0,
})
const dayFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric' })
const monthFmt = new Intl.DateTimeFormat(undefined, { month: 'short' })
const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
const longFmt = new Intl.DateTimeFormat(undefined, {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
})
const shortFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })

/** Whole prices drop the decimals (₹1,499), others keep them (₹1,499.50). */
export function formatPrice(value) {
  const n = Number(value)
  return Number.isInteger(n) ? priceFormatWhole.format(n) : priceFormat.format(n)
}
export const formatMoney = (value) => priceFormat.format(Number(value))

export function dateParts(iso) {
  const d = new Date(iso)
  return {
    day: dayFmt.format(d),
    month: monthFmt.format(d),
    weekday: weekdayFmt.format(d),
    time: timeFmt.format(d),
  }
}
export const formatDateTime = (iso) => longFmt.format(new Date(iso))
export const formatShortDateTime = (iso) => shortFmt.format(new Date(iso))

export const hasStarted = (iso, now = Date.now()) => new Date(iso).getTime() <= now

/** "in 3 hr", "tomorrow", "in 12 days". Returns "Started" once the event has begun. */
export function startsIn(iso, now = Date.now()) {
  const diff = new Date(iso).getTime() - now
  if (diff <= 0) return 'Started'
  const minutes = Math.round(diff / 60000)
  if (minutes < 60) return relative.format(Math.max(minutes, 1), 'minute')
  const hours = Math.round(diff / 3600000)
  if (hours < 24) return relative.format(hours, 'hour')
  return relative.format(Math.round(diff / 86400000), 'day')
}

const pad = (n) => String(n).padStart(2, '0')

/** ISO (UTC) -> the "YYYY-MM-DDTHH:mm" local string a datetime-local input expects. */
export function toLocalInputValue(iso) {
  const d = new Date(iso)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** datetime-local value (no timezone) -> ISO string with offset, which the API requires. */
export const fromLocalInputValue = (value) => new Date(value).toISOString()

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
export const initials = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || '?'