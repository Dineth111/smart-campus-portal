/**
 * Full-height overlay panel: locks body scroll, closes on Escape or backdrop click,
 * embeds NotificationsFullList so behaviour matches the /notifications page.
 */
import { useEffect, useState } from 'react'
import NotificationsFullList from './NotificationsFullList'
import NotificationPreferencesModal from './NotificationPreferencesModal'

function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path
        d="M18 6L6 18M6 6l12 12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function NotificationsSidePanel({ open, onClose }) {
  const [prefsOpen, setPrefsOpen] = useState(false)

  // Prevent the page behind the panel from scrolling while open.
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    function onKey(e) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useEffect(() => {
    if (!open) setPrefsOpen(false)
  }, [open])

  if (!open) return null

  return (
    <div className="notifPanelRoot" role="presentation">
      <button type="button" className="notifPanelBackdrop" onClick={onClose} aria-label="Close" />
      <aside className="notifPanel" role="dialog" aria-modal="true" aria-labelledby="notifPanelHeading">
        <div className="notifPanelHeader">
          <h2 id="notifPanelHeading" className="notifPanelTitle">
            All notifications
          </h2>
          <div className="notifPanelActions">
            <button
              type="button"
              className="btn btnGhost"
              onClick={() => setPrefsOpen(true)}
              aria-label="Notification preferences"
              title="Notification preferences"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4ZM3 12.6v-1.2l2.24-.37a7.2 7.2 0 0 1 .62-1.49l-1.33-1.86.85-.85 1.86 1.33c.48-.26.98-.46 1.5-.62L9.4 3h1.2l.37 2.24c.52.16 1.02.36 1.5.62l1.86-1.33.85.85-1.33 1.86c.26.48.46.98.62 1.5L21 11.4v1.2l-2.24.37c-.16.52-.36 1.02-.62 1.5l1.33 1.86-.85.85-1.86-1.33c-.48.26-.98.46-1.5.62L12.6 21h-1.2l-.37-2.24c-.52-.16-1.02-.36-1.5-.62l-1.86 1.33-.85-.85 1.33-1.86a7.2 7.2 0 0 1-.62-1.5L3 12.6Z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <button
              type="button"
              className="notifPanelClose"
              onClick={onClose}
              aria-label="Close"
            >
              <CloseIcon />
            </button>
          </div>
        </div>
        <div className="notifPanelBody">
          <NotificationsFullList onAfterItemNavigate={onClose} limit={200} />
        </div>
      </aside>
      <NotificationPreferencesModal open={prefsOpen} onClose={() => setPrefsOpen(false)} />
    </div>
  )
}
