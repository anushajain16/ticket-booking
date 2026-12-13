import client from './client.js'

export const fetchMyBookings = ({ signal } = {}) => client.get('/bookings/me', { signal }).then((r) => r.data)
export const cancelBooking = (id) => client.post(`/bookings/${id}/cancel`).then((r) => r.data)