import axios from 'axios'

// Friendly names for the API's field paths.
const FIELD_LABELS = {
  name: 'Name',
  email: 'Email',
  password: 'Password',
  code: 'Event code',
  venue: 'Venue',
  category: 'Category',
  starts_at: 'Start time',
  ticket_price: 'Ticket price',
  seats_available: 'Seats',
  seats: 'Seats',
  tickets: 'Tickets',
  min_price: 'Minimum price',
  max_price: 'Maximum price',
  date_from: 'From date',
  date_to: 'To date',
}

// Pydantic prefixes custom validator messages with "Value error, ".
const cleanMessage = (msg = '') => msg.replace(/^Value error,\s*/i, '')

function fieldOf(item) {
  const loc = Array.isArray(item?.loc) ? item.loc : []
  return [...loc].reverse().find((part) => typeof part === 'string' && part !== 'body' && part !== 'query')
}

/**
 * Turn any thrown error into one readable sentence.
 * The API returns `detail` as a STRING for most errors, but as an ARRAY of
 * {loc, msg, type} for 422 validation errors, so both shapes are handled.
 */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return error.code === 'ECONNABORTED'
        ? 'The server took too long to answer. Try again in a moment.'
        : 'Can’t reach the server. Check your connection and try again.'
    }
    const detail = error.response.data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail) && detail.length > 0) {
      return detail
        .map((item) => {
          const field = fieldOf(item)
          const label = FIELD_LABELS[field]
          const msg = cleanMessage(item.msg)
          return label ? `${label}: ${msg}` : msg
        })
        .join(' ')
    }
    if (error.response.status >= 500) return 'The server ran into a problem. Try again shortly.'
  }
  return fallback
}

/** Map a 422 response to { fieldName: message } so a form can mark the right inputs. */
export function getFieldErrors(error) {
  const detail = axios.isAxiosError(error) ? error.response?.data?.detail : null
  if (!Array.isArray(detail)) return {}
  const out = {}
  for (const item of detail) {
    const field = fieldOf(item)
    if (field && !out[field]) out[field] = cleanMessage(item.msg)
  }
  return out
}

export const getStatus = (error) => (axios.isAxiosError(error) ? error.response?.status : undefined)
export const isCancelled = (error) => axios.isCancel(error)