/**
 * Renders the full notification list: used on /notifications, in the side panel, and anywhere else
 * you need the same behaviour (load, poll while mounted, mark read, delete, navigate on click).
 */
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import {
  NOTIFICATIONS_UPDATED_EVENT,
  deleteNotification,
  emitNotificationsUpdated,
  getMyNotifications,
  markNotificationRead,
  resolveNotificationPath,
} from '../api/notificationService'

/** Human-readable timestamp for list rows. */
export function formatWhen(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString()
}

export default function NotificationsFullList({ onAfterItemNavigate, limit = 200 }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)

  /** Avoid overlapping GET /me when poll + visibility fire together. */
  const inFlightRef = useRef(false)

  const POLL_MS = 10_000

  // Initial fetch + periodic refresh while this component is visible (tab active).
  useEffect(() => {
    let active = true

    async function refresh({ showSpinner = false } = {}) {
      if (!active) return
      if (inFlightRef.current) return
      if (document.visibilityState !== 'visible') return

      inFlightRef.current = true
      if (showSpinner) setLoading(true)
      try {
        const data = await getMyNotifications(limit)
        if (active) setItems(Array.isArray(data) ? data : [])
      } catch {
        // ignore
      } finally {
        inFlightRef.current = false
        if (active) setLoading(false)
      }
    }

    // Initial load.
    refresh({ showSpinner: true })

    // While the panel is open (component mounted), poll for new notifications.
    const id = window.setInterval(() => refresh(), POLL_MS)

    function onVisibility() {
      refresh()
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      active = false
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [limit, user?.id])

  // When another part of the app calls emitNotificationsUpdated(), reload the list.
  useEffect(() => {
    function onRefresh() {
      ;(async () => {
        try {
          const data = await getMyNotifications(limit)
          setItems(Array.isArray(data) ? data : [])
        } catch {
          // ignore
        }
      })()
    }
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onRefresh)
    return () => window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onRefresh)
  }, [limit])

  // Row click: mark read, broadcast update, then go to the relevant page if resolveNotificationPath finds one.
  const handleActivate = async (n) => {
    try {
      await markNotificationRead(n?.id)
    } catch {
      // ignore
    }
    setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)))
    emitNotificationsUpdated()

    const path = resolveNotificationPath(n, user)
    if (path) {
      navigate(path)
    }
    onAfterItemNavigate?.()
  }

  /** Secondary action: mark read without navigating away. */
  const handleMarkReadOnly = async (e, n) => {
    e.stopPropagation()
    e.preventDefault()
    if (n.read) return
    try {
      await markNotificationRead(n.id)
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)))
      emitNotificationsUpdated()
    } catch {
      // ignore
    }
  }

  /** Remove one row locally and on the server. */
  const handleDelete = async (e, n) => {
    e.stopPropagation()
    e.preventDefault()
    try {
      await deleteNotification(n.id)
      setItems((prev) => prev.filter((x) => x.id !== n.id))
      emitNotificationsUpdated()
    } catch {
      // ignore
    }
  }

  return (
    <>
      {loading ? <p className="notifPanelLoading">Loading…</p> : null}
      {!loading && items.length === 0 ? <p className="notifPanelEmpty">No notifications</p> : null}

      {!loading && items.length > 0 ? (
        <div className="notifPageList" role="list">
          {items.map((n) => (
            <div
              key={n.id}
              className={`notifPageItem notifPageItemWithActions ${n.read ? '' : 'isUnread'}`.trim()}
              role="listitem"
            >
              <button type="button" className="notifPageItemBody" onClick={() => handleActivate(n)}>
                <div className="notifItemTop">
                  <div className="notifItemTitle">{n.title || 'Notification'}</div>
                  <div className="notifItemWhen">{formatWhen(n.createdAt)}</div>
                </div>
                <div className="notifItemMsg">{n.message || ''}</div>
              </button>
              <div className="notifItemActionRow">
                {!n.read ? (
                  <button
                    type="button"
                    className="btn btnNotifAction"
                    onClick={(e) => handleMarkReadOnly(e, n)}
                  >
                    Mark as read
                  </button>
                ) : null}
                <button type="button" className="btn btnNotifAction btnNotifDanger" onClick={(e) => handleDelete(e, n)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </>
  )
}
