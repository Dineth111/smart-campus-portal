import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, PlusCircle } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import { getMyUnreadCount } from '../../api/notificationService'
import { getAssignedToMeTickets } from '../../api/ticketService'

const STATUS_ORDER = ['IN_PROGRESS', 'RESOLVED', 'CLOSED']

function firstName(user) {
  const n = user?.name?.trim()
  if (n) {
    const p = n.split(/\s+/)[0]
    return p || 'there'
  }
  const e = user?.email?.split('@')[0]
  return e || 'there'
}

function greetingForHour(h) {
  if (h < 5) return 'Good evening'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function countByStatus(list, status) {
  return list.filter((t) => t.status === status).length
}

export default function TechnicianDashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [unreadNotifs, setUnreadNotifs] = useState(0)
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const refreshUnread = useCallback(async () => {
    try {
      setUnreadNotifs(await getMyUnreadCount())
    } catch {
      // ignore
    }
  }, [])

  const loadTickets = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await getAssignedToMeTickets()
      setTickets(Array.isArray(res.data) ? res.data : [])
    } catch (e) {
      setTickets([])
      setError(e?.response?.data?.message || e?.message || 'Failed to load tickets')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshUnread()
  }, [refreshUnread])

  useEffect(() => {
    void loadTickets()
  }, [loadTickets])

  const hour = new Date().getHours()
  const greeting = useMemo(() => greetingForHour(hour), [hour])
  const nameFirst = useMemo(() => firstName(user), [user])

  const stats = useMemo(() => {
    const total = tickets.length
    const active = countByStatus(tickets, 'IN_PROGRESS') + countByStatus(tickets, 'RESOLVED')
    const closed = countByStatus(tickets, 'CLOSED')
    return { total, active, closed }
  }, [tickets])

  const maxChart = Math.max(1, ...STATUS_ORDER.map((s) => countByStatus(tickets, s)))

  return (
    <div className="page adminDashboard">
      <section className="adminDashboardHero" aria-label="Technician welcome">
        <div className="adminDashboardHeroIntro">
          <div className="badge">Technician workspace</div>
          <h1 className="adminDashboardTitle">Dashboard</h1>
          <p className="pageSub" style={{ marginTop: 2 }}>
            {greeting}, {nameFirst}. Track manager-approved work assigned to you.
          </p>
        </div>
        <div className="adminDashboardHeroActions">
          <button
            type="button"
            className="btn btnPrimary btnWithIcon"
            onClick={() => navigate('/technician/maintenance')}
          >
            <PlusCircle size={18} strokeWidth={1.75} aria-hidden />
            View tickets
          </button>
          <button type="button" className="btn btnGhost" onClick={() => navigate('/bookings')}>
            Bookings
          </button>
          <button type="button" className="btn btnGhost" onClick={() => void loadTickets()}>
            Refresh
          </button>
        </div>
      </section>

      {error ? <div className="error">{error}</div> : null}

      <section className="statsGrid" aria-label="Summary">
        <article className="statCard">
          <div className="statLabel">My assigned tickets</div>
          <div className="statValue">{loading ? '—' : stats.total}</div>
        </article>
        <article className="statCard">
          <div className="statLabel">Active work</div>
          <div className="statValue">{loading ? '—' : stats.active}</div>
        </article>
        <article className="statCard">
          <div className="statLabel">Closed</div>
          <div className="statValue">{loading ? '—' : stats.closed}</div>
        </article>
        <article className="statCard">
          <div className="statLabel">Unread notifications</div>
          <div className="statValue">{unreadNotifs}</div>
        </article>
      </section>

      <section className="card adminResourcesGraph" aria-label="Work by status">
        <div className="adminResourcesGraphHeader">
          <h2 className="adminResourcesGraphTitle">Assigned work by status</h2>
          <button
            type="button"
            className="btn btnPrimary btnWithIcon"
            onClick={() => navigate('/technician/maintenance')}
          >
            <ArrowRight size={16} strokeWidth={2} aria-hidden />
            Open maintenance
          </button>
        </div>
        {loading ? (
          <p className="muted" style={{ margin: '0.5rem 0 0' }}>
            Loading…
          </p>
        ) : !error && tickets.length === 0 ? (
          <p className="muted" style={{ margin: '0.5rem 0 0' }}>
            No assigned tickets yet. When a manager approves and assigns work, it will show here.
          </p>
        ) : !error ? (
          <div className="chart">
            {STATUS_ORDER.map((s) => {
              const n = countByStatus(tickets, s)
              return (
                <div className="chartRow" key={s}>
                  <div className="chartLabel">{s.replace(/_/g, ' ')}</div>
                  <div className="chartBarWrap">
                    <div className="chartBar" style={{ width: `${Math.round((n / maxChart) * 100)}%` }} />
                  </div>
                  <div className="chartValue">{n}</div>
                </div>
              )
            })}
          </div>
        ) : null}
      </section>

      <div className="adminDashboardLower">
        <section className="card" aria-label="Focus">
          <h2>Today</h2>
          <p className="muted" style={{ marginTop: 0, marginBottom: 10, fontSize: '0.9rem' }}>
            You have {loading ? '…' : stats.active} ticket{stats.active === 1 ? '' : 's'} in progress or resolved
            (awaiting closure when applicable).
          </p>
          <div className="chart">
            {[
              { label: 'In progress', value: countByStatus(tickets, 'IN_PROGRESS') },
              { label: 'Resolved (pending close)', value: countByStatus(tickets, 'RESOLVED') },
              { label: 'Closed', value: countByStatus(tickets, 'CLOSED') },
            ].map((row) => (
              <div className="chartRow" key={row.label}>
                <div className="chartLabel">{row.label}</div>
                <div className="chartBarWrap">
                  <div
                    className="chartBar"
                    style={{
                      width: `${Math.round(
                        (row.value / Math.max(1, stats.total)) * 100,
                      )}%`,
                    }}
                  />
                </div>
                <div className="chartValue">{loading ? '—' : row.value}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="card" aria-label="Shortcuts">
          <h2>Shortcuts</h2>
          <p className="muted" style={{ marginTop: 0, marginBottom: 10 }}>
            Jump to technician tools.
          </p>
          <div className="adminQuickLinks adminQuickLinks--quad">
            <button type="button" className="adminQuickLink" onClick={() => navigate('/technician/maintenance')}>
              View tickets
              <span>Manager-approved &amp; assigned</span>
            </button>
            <button type="button" className="adminQuickLink" onClick={() => navigate('/technician/facilities')}>
              Facilities
              <span>Assets &amp; resources</span>
            </button>
            <button type="button" className="adminQuickLink" onClick={() => navigate('/bookings')}>
              Bookings
              <span>Your schedule</span>
            </button>
            <button type="button" className="adminQuickLink" onClick={() => navigate('/technician/notifications')}>
              Notifications
              <span>
                {unreadNotifs > 0
                  ? `${unreadNotifs} unread`
                  : 'Alerts & messages'}
              </span>
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
