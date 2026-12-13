import client from './client.js'

// /events/search works with no filters too, so the dashboard always uses it.
// Empty filters are dropped so they are never sent as blank query values.
export function searchEvents(filters = {}, { signal } = {}) {
  const params = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== '' && value != null),
  )
  return client.get('/events/search', { params, signal }).then((r) => r.data)
}

export const listEvents = () => client.get('/events').then((r) => r.data)
export const createEvent = (payload) => client.post('/events', payload).then((r) => r.data)
// PUT replaces the whole event, so callers must send every field.
export const updateEvent = (id, payload) => client.put(`/events/${id}`, payload).then((r) => r.data)
export const deleteEvent = (id) => client.delete(`/events/${id}`)
export const addSeats = (id, seats) => client.post(`/events/${id}/add-seats`, { seats }).then((r) => r.data)
export const bookEvent = (id, tickets) => client.post(`/events/${id}/book`, { tickets }).then((r) => r.data)