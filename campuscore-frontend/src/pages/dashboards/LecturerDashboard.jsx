import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import DashboardNotificationFeed from '../../components/DashboardNotificationFeed'

export default function LecturerDashboard() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const justCreated = location.state?.ticketCreated === true
  const photosN = Number(location.state?.photosUploaded) || 0

  return (
    <div className="lecturerProWrap">
      {justCreated ? (
        <p className="lecturerTicketSuccessBanner" role="status">
          Maintenance ticket submitted.
          {photosN > 0
            ? ` ${photosN} photo(s) are attached and visible to your manager.`
            : ' Your manager can review the details in Maintenance tickets.'}
        </p>
      ) : null}
      <header className="lecturerProHero">
        <div className="lecturerProHeroContent">
          <div className="badge">Lecturer Workspace</div>
          <h1 className="lecturerProTitle">Dashboard overview</h1>
          <p className="lecturerProSub">
            Welcome back, {user?.name || 'Lecturer'}. Signed in as {user?.email}.
          </p>
          <div className="lecturerProHeroActions">
            <button type="button" className="btn btnPrimary" onClick={() => navigate(0)}>
              Refresh
            </button>
            <a className="btn" href="mailto:support@campuscore.local">
              Contact Support
            </a>
          </div>
        </div>
        <img
          className="lecturerProHeroImage"
          src="https://img.icons8.com/fluency/320/teacher.png"
          alt="Lecturer dashboard illustration"
        />
      </header>

      <section className="lecturerProMetrics">
        <article className="lecturerMetricCard">
          <img src="https://img.icons8.com/fluency/96/appointment-reminders.png" alt="" aria-hidden="true" />
          <div className="lecturerMetricText">
            <span>Reminders</span>
            <strong>Stay on track</strong>
          </div>
        </article>
        <article className="lecturerMetricCard">
          <img src="https://img.icons8.com/fluency/96/clock--v1.png" alt="" aria-hidden="true" />
          <div className="lecturerMetricText">
            <span>Today</span>
            <strong>Plan your day</strong>
          </div>
        </article>
        <article className="lecturerMetricCard">
          <img src="https://img.icons8.com/fluency/96/communication.png" alt="" aria-hidden="true" />
          <div className="lecturerMetricText">
            <span>Updates</span>
            <strong>Latest announcements</strong>
          </div>
        </article>
      </section>

      <DashboardNotificationFeed
        title="Notifications"
        bookingsLink="/lecturer/bookings"
        className="lecturerNotifFeed"
      />

      <section className="lecturerProGrid">
        <article className="card lecturerProCard">
          <h2>Action center</h2>
          <p>Quick shortcuts for common lecturer activities.</p>
          <div className="lecturerProActions">
            <button className="btn btnPrimary" type="button" onClick={() => navigate('/lecturer/bookings')}>
              Open Bookings
            </button>
            <button className="btn" type="button" onClick={() => navigate('/lecturer/resources')}>
              Browse Resources
            </button>
            <a className="btn" href="mailto:support@campuscore.local?subject=Lecturer%20Dashboard%20Help">
              Help & Support
            </a>
          </div>
        </article>

        <article className="card lecturerProCard">
          <h2>Daily checklist</h2>
          <div className="lecturerProChecklist">
            <div>Review today’s schedule and priorities.</div>
            <div>Check for new announcements or updates.</div>
            <div>Plan tasks and follow-ups for tomorrow.</div>
          </div>
        </article>
      </section>
    </div>
  )
}
