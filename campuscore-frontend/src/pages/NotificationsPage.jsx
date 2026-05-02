/**
 * Full-page notifications view (route: /notifications).
 * Lists the signed-in user’s items from the API; list logic lives in NotificationsFullList.
 */
import { useState } from 'react'
import NotificationsFullList from '../components/NotificationsFullList'
import NotificationPreferencesModal from '../components/NotificationPreferencesModal'

export default function NotificationsPage() {
  const [prefsOpen, setPrefsOpen] = useState(false)

  return (
    <main className="home">
      <header className="homeHeader">
        <div className="badge">Notifications</div>
        <h1 className="homeTitle">All notifications</h1>
        <p className="homeSubtitle">Recent system updates and alerts.</p>
        <div style={{ marginTop: 12 }}>
          <button
            className="btn btnGhost"
            type="button"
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
        </div>
      </header>

      <section className="card" aria-label="Notification list">
        <NotificationsFullList limit={200} />
      </section>

      <NotificationPreferencesModal open={prefsOpen} onClose={() => setPrefsOpen(false)} />
    </main>
  )
}
