import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import * as ticketService from '../../api/ticketService'

const STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'REJECTED']

function countByStatus(tickets, status) {
  return tickets.filter((t) => t.status === status).length
}

export default function ManagerDashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await ticketService.getTickets({})
      setTickets(Array.isArray(res.data) ? res.data : [])
    } catch (e) {
      setTickets([])
      setError(e?.response?.data?.message || e?.message || 'Failed to load tickets')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const stats = useMemo(() => {
    const total = tickets.length
    return {
      total,
      open: countByStatus(tickets, 'OPEN'),
      inProgress: countByStatus(tickets, 'IN_PROGRESS'),
      resolved: countByStatus(tickets, 'RESOLVED'),
      closed: countByStatus(tickets, 'CLOSED'),
      rejected: countByStatus(tickets, 'REJECTED'),
    }
  }, [tickets])

  const maxChart = Math.max(1, ...STATUSES.map((s) => countByStatus(tickets, s)))

  return (
    <div className="page adminDashboard">
      <section className="adminDashboardHero" aria-label="Manager welcome">
        <div className="adminDashboardHeroIntro">
          <div className="badge">Manager Workspace</div>
          <h1 className="adminDashboardTitle">Dashboard</h1>
          <p className="pageSub" style={{ marginTop: 2 }}>
            Welcome back, {user?.name?.trim() || 'Manager'}. Here is your operations snapshot.
          </p>
        </div>

        <div className="adminDashboardHeroActions">
          <button type="button" className="btn btnPrimary" onClick={() => void load()}>
            Refresh
          </button>

          <a className="btn" href="mailto:support@campuscore.local">
            Contact support
          </a>

          <button type="button" className="btn btnGhost" onClick={() => navigate('/manager/tickets')}>
            View tickets
          </button>

          <button type="button" className="btn btnGhost" onClick={() => navigate('/manager/bookings')}>
            Bookings
          </button>
        </div>
      </section>

      {error ? <div className="error">{error}</div> : null}

      <section className="statsGrid" aria-label="Ticket counts">
        <article className="statCard">
          <div className="statLabel">Total tickets</div>
          <div className="statValue">{loading ? '—' : stats.total}</div>
        </article>

        <article className="statCard">
          <div className="statLabel">Open (awaiting approval)</div>
          <div className="statValue">{loading ? '—' : stats.open}</div>
        </article>

        <article className="statCard">
          <div className="statLabel">In progress</div>
          <div className="statValue">{loading ? '—' : stats.inProgress}</div>
        </article>

        <article className="statCard">
          <div className="statLabel">Resolved</div>
          <div className="statValue">{loading ? '—' : stats.resolved}</div>
        </article>

        <article className="statCard">
          <div className="statLabel">Closed</div>
          <div className="statValue">{loading ? '—' : stats.closed}</div>
        </article>

        <article className="statCard">
          <div className="statLabel">Rejected</div>
          <div className="statValue">{loading ? '—' : stats.rejected}</div>
        </article>
      </section>

      <section className="card adminResourcesGraph" aria-label="Tickets by status">
        <div className="adminResourcesGraphHeader">
          <h2 className="adminResourcesGraphTitle">Tickets by status</h2>
          <button type="button" className="btn btnGhost" onClick={() => void load()}>
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="muted" style={{ margin: '0.5rem 0 0' }}>
            Loading…
          </p>
        ) : !error && tickets.length === 0 ? (
          <p className="muted" style={{ margin: '0.5rem 0 0' }}>
            No maintenance tickets yet. Lecturers and staff will appear here when they report issues.
          </p>
        ) : !error ? (
          <div className="chart">
            {STATUSES.map((s) => {
              const n = countByStatus(tickets, s)
              return (
                <div className="chartRow" key={s}>
                  <div className="chartLabel">{s.replace(/_/g, ' ')}</div>
                  <div className="chartBarWrap">
                    <div
                      className="chartBar"
                      style={{ width: `${Math.round((n / maxChart) * 100)}%` }}
                    />
                  </div>
                  <div className="chartValue">{n}</div>
                </div>
              )
            })}
          </div>
        ) : null}
      </section>

      <div className="adminDashboardLower">
        <section className="card" aria-label="Pipeline">
          <h2>Pipeline</h2>
          <p className="muted" style={{ marginTop: 0, marginBottom: 10, fontSize: '0.9rem' }}>
            Open tickets need manager approval. In progress items are ready for technicians.
          </p>

          <div className="chart">
            {[
              { label: 'Awaiting you (OPEN)', value: stats.open },
              { label: 'WIP (IN_PROGRESS)', value: stats.inProgress },
              { label: 'Done (RESOLVED + CLOSED)', value: stats.resolved + stats.closed },
            ].map((row) => (
              <div className="chartRow" key={row.label}>
                <div className="chartLabel">{row.label}</div>
                <div className="chartBarWrap">
                  <div
                    className="chartBar"
                    style={{
                      width: `${Math.round((row.value / Math.max(1, stats.total)) * 100)}%`,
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
            Jump to common manager tasks.
          </p>

          <div className="adminQuickLinks">
            <button
              type="button"
              className="adminQuickLink"
              onClick={() => navigate('/manager/tickets')}
            >
              View tickets
              <span>Approve, assign, delete</span>
            </button>

            <button
              type="button"
              className="adminQuickLink"
              onClick={() => navigate('/manager/bookings')}
            >
              Bookings
              <span>Campus schedule</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}