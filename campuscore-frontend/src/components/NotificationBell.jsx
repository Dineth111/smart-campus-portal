/**
 * Header bell: shows unread badge, dropdown with the latest few items, and “Show all”
 * (opens the global side panel when NotificationPanelProvider is present, else navigates to /notifications).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import {
  NOTIFICATIONS_UPDATED_EVENT,
  deleteNotification,
  emitNotificationsUpdated,
  getMyNotifications,
  getMyUnreadCount,
  markNotificationRead,
  resolveNotificationPath,
} from '../api/notificationService'
import { useNotificationPanel } from '../context/NotificationPanelContext'

function formatWhen(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString()
}

function BellIcon({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2Zm6-6V11a6 6 0 0 0-5-5.91V4a1 1 0 1 0-2 0v1.09A6 6 0 0 0 6 11v5l-2 2v1h16v-1l-2-2Z"
        fill="currentColor"
      />
    </svg>
  )
}

/** How often to refresh the badge count while the app is open (lightweight GET). */
const UNREAD_POLL_MS = 45_000

export default function NotificationBell({ className = '' }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const notificationPanel = useNotificationPanel()
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const rootRef = useRef(null)

  const badgeText = useMemo(() => {
    if (!unread) return ''
    return unread > 99 ? '99+' : String(unread)
  }, [unread])

  // First paint: load unread count once.
  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const c = await getMyUnreadCount()
        if (active) setUnread(c)
      } catch {
        // ignore
      }
    })()
    return () => {
      active = false
    }
  }, [])

  // Keep badge roughly in sync without opening the dropdown.
  useEffect(() => {
    const id = window.setInterval(async () => {
      try {
        const c = await getMyUnreadCount()
        setUnread(c)
      } catch {
        // ignore
      }
    }, UNREAD_POLL_MS)
    return () => clearInterval(id)
  }, [])

  // When the user returns to the tab, refresh count (and list if dropdown is open).
  useEffect(() => {
    function onVisibility() {
      if (document.visibilityState !== "visible") return
      ;(async () => {
        try {
          const c = await getMyUnreadCount()
          setUnread(c)
          if (open) {
            const data = await getMyNotifications(5)
            setItems(Array.isArray(data) ? data : [])
          }
        } catch {
          // ignore
        }
      })()
    }
    document.addEventListener("visibilitychange", onVisibility)
    return () => document.removeEventListener("visibilitychange", onVisibility)
  }, [open])

  // Opening the dropdown loads the five most recent notifications for preview.
  useEffect(() => {
    if (!open) return

    let active = true
    setLoading(true)
    ;(async () => {
      try {
        const data = await getMyNotifications(5)
        if (!active) return
        setItems(Array.isArray(data) ? data : [])
        const c = await getMyUnreadCount()
        if (active) setUnread(c)
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [open])

  // Cross-component refresh after read/delete elsewhere (same event as NotificationsFullList).
  useEffect(() => {
    const onUpdate = () => {
      ;(async () => {
        try {
          const c = await getMyUnreadCount()
          setUnread(c)
          if (open) {
            const data = await getMyNotifications(5)
            setItems(Array.isArray(data) ? data : [])
          }
        } catch {
          // ignore
        }
      })()
    }
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdate)
    return () => window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdate)
  }, [open])

  // Click outside closes the dropdown.
  useEffect(() => {
    function onDocMouseDown(e) {
      const el = rootRef.current
      if (!el) return
      if (!el.contains(e.target)) {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', onDocMouseDown)
    return () => document.removeEventListener('mousedown', onDocMouseDown)
  }, [])

  /** Prefer slide-over panel when available; otherwise go to the dedicated notifications route. */
  const handleGoAll = () => {
    setOpen(false)
    if (notificationPanel) {
      notificationPanel.openPanel()
    } else {
      navigate('/notifications')
    }
  }

  /** Same as list row activate: read + navigate, or open full panel if there is no deep link. */
  const handleClickItem = async (n) => {
    try {
      await markNotificationRead(n?.id)
    } catch {
      // ignore
    }
    emitNotificationsUpdated()
    setOpen(false)
    const path = resolveNotificationPath(n, user)
    if (path) {
      navigate(path)
    } else if (notificationPanel) {
      notificationPanel.openPanel()
    } else {
      navigate('/notifications')
    }
  }

  const handleMarkReadOne = async (e, n) => {
    e.stopPropagation()
    e.preventDefault()
    if (n.read) return
    try {
      await markNotificationRead(n.id)
      emitNotificationsUpdated()
    } catch {
      // ignore
    }
  }

  const handleDeleteOne = async (e, n) => {
    e.stopPropagation()
    e.preventDefault()
    try {
      await deleteNotification(n.id)
      emitNotificationsUpdated()
    } catch {
      // ignore
    }
  }

  return (
    <div ref={rootRef} className={`notifRoot ${className}`.trim()}>
      <button
        type="button"
        className="notifBtn"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        aria-expanded={open}
      >
        <BellIcon />
        {badgeText ? <span className="notifBadge">{badgeText}</span> : null}
      </button>

      {open ? (
        <div className="notifDropdown" role="dialog" aria-label="Notifications">
          <div className="notifDropdownHeader">
            <div className="notifDropdownTitle">Notifications</div>
            <button type="button" className="btn btnGhost" onClick={handleGoAll}>
              Show all
            </button>
          </div>

          {loading ? <div className="notifEmpty">Loading…</div> : null}
          {!loading && items.length === 0 ? <div className="notifEmpty">No notifications</div> : null}

          {!loading && items.length > 0 ? (
            <div className="notifList" role="list">
              {items.map((n) => (
                <div
                  key={n.id}
                  className={`notifItem notifItemWithActions ${n.read ? '' : 'isUnread'}`.trim()}
                  role="listitem"
                >
                  <button type="button" className="notifItemBody" onClick={() => handleClickItem(n)}>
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
                        onClick={(e) => handleMarkReadOne(e, n)}
                      >
                        Mark as read
                      </button>
                    ) : null}
                    <button type="button" className="btn btnNotifAction btnNotifDanger" onClick={(e) => handleDeleteOne(e, n)}>
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
