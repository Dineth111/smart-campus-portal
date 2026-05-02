import { useMemo } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Roles, normalizeRole } from '../auth/roles'
import BookingsPage from './BookingsPage'

/**
 * Shared /bookings route: managers are redirected into the shell at /manager/bookings
 * so the sidebar stays visible (same UX as lecturer/admin nested bookings).
 */
export default function BookingsEntry() {
  const { user } = useAuth()
  const isManager = useMemo(
    () => (user?.roles ?? []).map(normalizeRole).includes(Roles.MANAGER),
    [user],
  )
  if (isManager) return <Navigate to="/manager/bookings" replace />
  return <BookingsPage />
}
