/**
 * Modal for editing notification preferences (channels + type categories).
 */
import { useEffect, useMemo, useState } from 'react'
import {
  getMyNotificationPreferences,
  updateMyNotificationPreferences,
} from '../api/notificationService'

const TYPE_OPTIONS = [
  {
    key: 'BOOKING',
    label: 'Bookings',
    description: 'Requests, approvals, rejections, and cancellations.',
  },
  {
    key: 'TICKET',
    label: 'Maintenance tickets',
    description: 'Assignments, approvals, and resolution updates.',
  },
  {
    key: 'RESOURCE',
    label: 'Resources',
    description: 'Availability and resource-related updates.',
  },
  {
    key: 'SYSTEM',
    label: 'System updates',
    description: 'General product and account notifications.',
  },
]

const DEFAULT_PREFS = {
  inAppEnabled: true,
  emailEnabled: true,
  typePreferences: {},
}

function buildTypePreferences(current) {
  const base = current && typeof current === 'object' ? current : {}
  const next = {}
  TYPE_OPTIONS.forEach(({ key }) => {
    next[key] = typeof base[key] === 'boolean' ? base[key] : true
  })
  return next
}

function normalizePrefs(data) {
  const normalized = { ...DEFAULT_PREFS }
  if (data && typeof data === 'object') {
    if (typeof data.inAppEnabled === 'boolean') normalized.inAppEnabled = data.inAppEnabled
    if (typeof data.inApp === 'boolean') normalized.inAppEnabled = data.inApp
    if (typeof data.emailEnabled === 'boolean') normalized.emailEnabled = data.emailEnabled
    if (typeof data.email === 'boolean') normalized.emailEnabled = data.email

    const typePrefs =
      data.typePreferences || data.typePrefs || data.types || data.categoryPreferences
    if (typePrefs && typeof typePrefs === 'object') {
      normalized.typePreferences = buildTypePreferences(typePrefs)
    }
  }

  if (!normalized.typePreferences || Object.keys(normalized.typePreferences).length === 0) {
    normalized.typePreferences = buildTypePreferences({})
  }
  return normalized
}

export default function NotificationPreferencesModal({ open, onClose }) {
  const [prefs, setPrefs] = useState(DEFAULT_PREFS)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const typeRows = useMemo(() => TYPE_OPTIONS, [])

  useEffect(() => {
    if (!open) return
    let active = true
    setLoading(true)
    setError('')

    ;(async () => {
      try {
        const data = await getMyNotificationPreferences()
        if (active) setPrefs(normalizePrefs(data))
      } catch {
        if (active) setError('Unable to load preferences. Please try again.')
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    function onKey(e) {
      if (e.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const toggleChannel = (key) => (e) => {
    const checked = e.target.checked
    setPrefs((prev) => ({ ...prev, [key]: checked }))
  }

  const toggleType = (key) => (e) => {
    const checked = e.target.checked
    setPrefs((prev) => ({
      ...prev,
      typePreferences: {
        ...prev.typePreferences,
        [key]: checked,
      },
    }))
  }

  const handleSave = async () => {
    setSaving(true)
    setError('')

    const payload = {
      inAppEnabled: prefs.inAppEnabled,
      emailEnabled: prefs.emailEnabled,
      typePreferences: buildTypePreferences(prefs.typePreferences),
    }

    try {
      const data = await updateMyNotificationPreferences(payload)
      setPrefs(normalizePrefs(data))
      onClose?.()
    } catch {
      setError('Failed to save preferences. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="adminModalOverlay notifPrefsOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notification-preferences-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.()
      }}
    >
      <div className="adminModal notifPrefsModal">
        <section className="card adminModalCard">
          <div className="adminModalCardTop">
            <div>
              <h2 id="notification-preferences-title">Notification preferences</h2>
              <p className="muted">Choose how and when you want to be notified.</p>
            </div>
            <button type="button" className="btn" onClick={onClose} disabled={saving}>
              Close
            </button>
          </div>

          {loading ? <p className="notifPanelLoading">Loading…</p> : null}
          {!loading ? (
            <form className="notifPrefsForm" onSubmit={(e) => e.preventDefault()}>
              <div>
                <h3>Channels</h3>
                <div className="notifPrefsRow">
                  <input
                    id="notif-pref-inapp"
                    type="checkbox"
                    checked={!!prefs.inAppEnabled}
                    onChange={toggleChannel('inAppEnabled')}
                    disabled={saving}
                  />
                  <span>
                    <strong>In-app notifications</strong>
                    <span className="muted">Show alerts in the app interface.</span>
                  </span>
                </div>
                <div className="notifPrefsRow">
                  <input
                    id="notif-pref-email"
                    type="checkbox"
                    checked={!!prefs.emailEnabled}
                    onChange={toggleChannel('emailEnabled')}
                    disabled={saving}
                  />
                  <span>
                    <strong>Email notifications</strong>
                    <span className="muted">Send updates to your registered email.</span>
                  </span>
                </div>
              </div>

              <div>
                <h3>Notification types</h3>
                {typeRows.map((row) => (
                  <div className="notifPrefsRow" key={row.key}>
                    <input
                      id={`notif-pref-type-${row.key.toLowerCase()}`}
                      type="checkbox"
                      checked={prefs.typePreferences?.[row.key] ?? true}
                      onChange={toggleType(row.key)}
                      disabled={saving}
                    />
                    <span>
                      <strong>{row.label}</strong>
                      <span className="muted">{row.description}</span>
                    </span>
                  </div>
                ))}
              </div>

              {error ? <p className="notifPrefsError">{error}</p> : null}

              <div className="confirmDialogActions notifPrefsActions">
                <button type="button" className="btn btnGhost" onClick={onClose} disabled={saving}>
                  Cancel
                </button>
                <button type="button" className="btn btnPrimary" onClick={handleSave} disabled={saving}>
                  {saving ? 'Saving…' : 'Save preferences'}
                </button>
              </div>
            </form>
          ) : null}
        </section>
      </div>
    </div>
  )
}
