import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { normalizeRole, pickLandingPath } from '../auth/roles'

export default function ProtectedRoute({ anyOf }) {
  const { isAuthenticated, user } = useAuth()
  const location = useLocation()

  if (!isAuthenticated) {
    return <Navigate to="/signin" replace state={{ from: location }} />
  }

  const roles = (user?.roles ?? []).map(normalizeRole).filter(Boolean)
  const required = (anyOf ?? []).map(normalizeRole).filter(Boolean)

  const ok = required.length === 0 || required.some((r) => roles.includes(r))
  if (!ok) return <Navigate to={pickLandingPath(roles)} replace />

  return <Outlet />
}
