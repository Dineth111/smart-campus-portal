import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import {
  NOTIFICATIONS_UPDATED_EVENT,
  emitNotificationsUpdated,
  getMyNotifications,
  getMyUnreadCount,
  markNotificationRead,
  resolveNotificationPath,
} from '../api/notificationService'
import { formatWhen } from './NotificationsFullList'

const POLL_MS = 45_000

/**
 * Compact “recent notifications” block for admin/lecturer dashboards.
 * Relies on the same API as the bell; uses polling so new booking alerts appear without a full reload.
 */
export default function DashboardNotificationFeed({
  title = 'Recent notifications',
  limit = 6,
  bookingsLink,
  className = '',
}) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      try {
        const [data, c] = await Promise.all([getMyNotifications(limit), getMyUnreadCount()])
        if (!active) return
        setItems(Array.isArray(data) ? data : [])
        setUnread(typeof c === 'number' ? c : 0)
      } catch {
        if (active) {
          setItems([])
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [limit])

  useEffect(() => {
    function refresh() {
      ;(async () => {
        try {
          const [data, c] = await Promise.all([getMyNotifications(limit), getMyUnreadCount()])
          setItems(Array.isArray(data) ? data : [])
          setUnread(typeof c === 'number' ? c : 0)
        } catch {
          // ignore
        }
      })()
    }
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, refresh)
    const id = window.setInterval(refresh, POLL_MS)
    return () => {
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, refresh)
      clearInterval(id)
    }
  }, [limit])

  useEffect(() => {
    function onVis() {
      if (document.visibilityState !== 'visible') return
      ;(async () => {
        try {
          const [data, c] = await Promise.all([getMyNotifications(limit), getMyUnreadCount()])
          setItems(Array.isArray(data) ? data : [])
          setUnread(typeof c === 'number' ? c : 0)
        } catch {
          // ignore
        }
      })()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [limit])

  async function onRowActivate(n) {
    try {
      await markNotificationRead(n?.id)
    } catch {
      // ignore
    }
    emitNotificationsUpdated()
    const path = resolveNotificationPath(n, user)
    if (path) navigate(path)
  }

  return (
    <section className={`card ${className}`.trim()} aria-label="Recent notifications">
      <div
        className="pageHeaderRow"
        style={{ marginBottom: 12, alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
      >
        <h2 className="pageTitle" style={{ fontSize: '1.1rem', margin: 0 }}>
          {title}
        </h2>
        {unread > 0 ? (
          <span className="badge" style={{ fontSize: '0.75rem' }}>
            {unread} unread
          </span>
        ) : null}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {bookingsLink ? (
            <Link className="btn btnGhost" to={bookingsLink}>
              Open bookings
            </Link>
          ) : null}
          <Link className="btn btnPrimary" to="/notifications">
            View all
          </Link>
        </div>
      </div>

      {loading ? <p className="muted">Loading…</p> : null}
      {!loading && items.length === 0 ? <p className="muted">No notifications yet.</p> : null}

      {!loading && items.length > 0 ? (
        <ul className="dashboardNotifList" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {items.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                className={`dashboardNotifRow ${n.read ? '' : 'isUnread'}`}
                onClick={() => onRowActivate(n)}
                style={{
                  display: 'block',
                  width: '100%',
                  textAlign: 'left',
                  padding: '10px 12px',
                  marginBottom: 6,
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  background: n.read ? 'var(--surface)' : 'var(--surface-muted)',
                  cursor: 'pointer',
                }}
              >
                <div className="notifItemTop" style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <div className="notifItemTitle" style={{ fontWeight: 600 }}>
                    {n.title || 'Notification'}
                  </div>
                  <div className="notifItemWhen" style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    {formatWhen(n.createdAt)}
                  </div>
                </div>
                <div className="notifItemMsg" style={{ fontSize: '0.9rem', marginTop: 4, color: 'var(--text-h)' }}>
                  {n.message || ''}
                </div>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
