import { hasStarted } from './format.js'
import { Music, Mic, Trophy, Drama } from 'lucide-react'

export const CATEGORIES = [
  { value: 'concert', label: 'Concert', icon: Music },
  { value: 'conference', label: 'Conference', icon: Mic },
  { value: 'sports', label: 'Sports', icon: Trophy },
  { value: 'theatre', label: 'Theatre', icon: Drama },
]
export const categoryMeta = (value) => CATEGORIES.find((c) => c.value === value) ?? CATEGORIES[0]

// Photos in public/images/events/<category>-<n>.jpg (Unsplash License).
const IMAGE_COUNT = { concert: 4, conference: 3, sports: 4, theatre: 2 }

/** A photo for the event's category. The id picks which one, so an event keeps the same photo everywhere. */
export function eventImage(event) {
  const category = categoryMeta(event.category).value
  const index = Math.abs(Number(event.id) || 0) % IMAGE_COUNT[category]
  return `/images/events/${category}-${index + 1}.jpg`
}

export const LOW_SEATS = 10

/**
 * One place for the "can this be booked?" rules, mirroring the server:
 * started events and sold-out events are not bookable.
 * The server still enforces both; this only keeps the UI honest.
 */
export function availability(event, now = Date.now()) {
  if (hasStarted(event.starts_at, now)) return { state: 'started', label: 'Started', canBook: false }
  if (event.seats_available <= 0) return { state: 'soldout', label: 'Sold out', canBook: false }
  if (event.seats_available <= LOW_SEATS) {
    return { state: 'low', label: `Only ${event.seats_available} left`, canBook: true }
  }
  return { state: 'open', label: `${event.seats_available} seats left`, canBook: true }
}