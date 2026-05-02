import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { normalizeRole, pickLandingPath } from '../auth/roles'

export default function RequireRole({ anyOf }) {
  const { user } = useAuth()
  const roles = (user?.roles ?? []).map(normalizeRole).filter(Boolean)
  const required = (anyOf ?? []).map(normalizeRole).filter(Boolean)

  const ok = required.length === 0 || required.some((r) => roles.includes(r))
  if (!ok) return <Navigate to={pickLandingPath(roles)} replace />

  return <Outlet />
}
