import { http } from './http'

export function createBooking(data) {
  return http.post('/api/bookings', data)
}

export function getMyBookings() {
  return http.get('/api/bookings/my')
}

export function getAllBookings(params) {
  return http.get('/api/bookings', { params })
}

export function approveBooking(id) {
  return http.put(`/api/bookings/${id}/approve`)
}

export function rejectBooking(id, reason) {
  return http.put(`/api/bookings/${id}/reject`, { reason })
}

export function cancelBooking(id, reason) {
  const payload = reason ? { reason } : undefined
  return http.delete(`/api/bookings/${id}`, payload ? { data: payload } : undefined)
}
