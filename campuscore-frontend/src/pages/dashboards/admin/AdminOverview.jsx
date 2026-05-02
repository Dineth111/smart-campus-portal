import { useEffect, useMemo, useState } from 'react'
import { PlusCircle } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { http } from '../../../api/http'
import * as resourceService from '../../../api/resourceService'

function countRole(users, role) {
  const r = String(role).toUpperCase()
  return users.filter((u) => (u.roles ?? []).map((x) => String(x).toUpperCase()).includes(r)).length
}

function extractResourceItems(payload) {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.content)) return payload.content
  if (Array.isArray(payload?.items)) return payload.items
  if (Array.isArray(payload?.data)) return payload.data
  return []
}

function aggregateResourceCounts(items, keyFn) {
  const map = new Map()
  for (const r of items) {
    const key = keyFn(r) || '—'
    const label = String(key).trim() || '—'
    map.set(label, (map.get(label) || 0) + 1)
  }
  return [...map.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
}

export default function AdminOverview() {
  const navigate = useNavigate()
  const location = useLocation()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [resourceItems, setResourceItems] = useState([])
  const [resourcesLoading, setResourcesLoading] = useState(true)
  const [resourcesError, setResourcesError] = useState(null)

  useEffect(() => {
    let mounted = true
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const res = await http.get('/api/admin/users')
        if (!mounted) return
        setUsers(res.data ?? [])
      } catch (err) {
        if (!mounted) return
        const msg = err?.response?.data?.message || err?.message || 'Failed to load users'
        setError(msg)
      } finally {
        if (mounted) setLoading(false)
      }
    }
    load()
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    let mounted = true
    async function loadResources() {
      setResourcesLoading(true)
      setResourcesError(null)
      try {
        const res = await resourceService.getAllResources({ page: 0, size: 500 })
        if (!mounted) return
        setResourceItems(extractResourceItems(res?.data))
      } catch (err) {
        if (!mounted) return
        const msg = err?.response?.data?.message || err?.message || 'Failed to load resources'
        setResourcesError(msg)
        setResourceItems([])
      } finally {
        if (mounted) setResourcesLoading(false)
      }
    }
    loadResources()
    return () => {
      mounted = false
    }
  }, [])

  const stats = useMemo(() => {
    const total = users.length
    const students = countRole(users, 'STUDENT')
    const technicians = countRole(users, 'TECHNICIAN')
    const lecturers = countRole(users, 'LECTURE')
    const managers = countRole(users, 'MANAGER')
    return { total, students, technicians, lecturers, managers }
  }, [users])

  const max = Math.max(1, stats.students, stats.technicians, stats.lecturers, stats.managers)

  const resourcesByType = useMemo(
    () => aggregateResourceCounts(resourceItems, (r) => r?.type),
    [resourceItems],
  )
  const resourcesByStatus = useMemo(
    () => aggregateResourceCounts(resourceItems, (r) => (r?.status != null ? String(r.status) : '—')),
    [resourceItems],
  )
  const maxResourceCount = useMemo(() => {
    const vals = [...resourcesByType, ...resourcesByStatus].map((x) => x.value)
    return Math.max(1, ...vals)
  }, [resourcesByType, resourcesByStatus])

  return (
    <div className="page adminDashboard">
      <section className="adminDashboardHero" aria-label="Admin welcome">
        <div className="adminDashboardHeroIntro">
          <div className="badge">Admin workspace</div>
          <h1 className="adminDashboardTitle">Dashboard</h1>
          <p className="pageSub" style={{ marginTop: 2 }}>
            User counts, role mix, and shortcuts to manage campus resources.
          </p>
        </div>
        <div className="adminDashboardHeroActions">
          <button
            type="button"
            className="btn btnPrimary btnWithIcon"
            onClick={() => navigate('/admin/add-users', { state: { from: location.pathname } })}
          >
            <PlusCircle size={18} strokeWidth={1.75} aria-hidden />
            Add new user
          </button>
          <button type="button" className="btn btnGhost" onClick={() => navigate('/admin/bookings')}>
            Bookings
          </button>
          <button type="button" className="btn btnGhost" onClick={() => navigate('/admin/resources')}>
            Resources
          </button>
        </div>
      </section>

      {error ? <div className="error">{error}</div> : null}

      <section className="statsGrid" aria-label="Stats">
        <article className="statCard">
          <div className="statLabel">Total users</div>
          <div className="statValue">{loading ? '—' : stats.total}</div>
        </article>
        <article className="statCard">
          <div className="statLabel">Students</div>
          <div className="statValue">{loading ? '—' : stats.students}</div>
        </article>
        <article className="statCard">
          <div className="statLabel">Technicians</div>
          <div className="statValue">{loading ? '—' : stats.technicians}</div>
        </article>
        <article className="statCard">
          <div className="statLabel">Lecturers</div>
          <div className="statValue">{loading ? '—' : stats.lecturers}</div>
        </article>
        <article className="statCard">
          <div className="statLabel">Managers</div>
          <div className="statValue">{loading ? '—' : stats.managers}</div>
        </article>
      </section>

      <section className="card adminResourcesGraph" aria-label="Resources overview">
        <div className="adminResourcesGraphHeader">
          <h2 className="adminResourcesGraphTitle">Resources</h2>
          <button type="button" className="btn btnGhost" onClick={() => navigate('/admin/resources')}>
            Manage resources
          </button>
        </div>
        {resourcesError ? <div className="error">{resourcesError}</div> : null}
        {resourcesLoading ? (
          <p className="muted" style={{ margin: '0.5rem 0 0' }}>
            Loading resources…
          </p>
        ) : !resourcesError && resourceItems.length === 0 ? (
          <p className="muted" style={{ margin: '0.5rem 0 0' }}>
            No resources yet. Add one from Resources or the sidebar.
          </p>
        ) : !resourcesError ? (
          <div className="adminResourcesGraphGrids">
            <div>
              <h3 className="adminChartSubheading">By type</h3>
              <div className="chart">
                {resourcesByType.map((item) => (
                  <div className="chartRow" key={`type-${item.label}`}>
                    <div className="chartLabel">{item.label}</div>
                    <div className="chartBarWrap">
                      <div
                        className="chartBar adminChartBarAlt"
                        style={{ width: `${Math.round((item.value / maxResourceCount) * 100)}%` }}
                      />
                    </div>
                    <div className="chartValue">{item.value}</div>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h3 className="adminChartSubheading">By status</h3>
              <div className="chart">
                {resourcesByStatus.map((item) => (
                  <div className="chartRow" key={`st-${item.label}`}>
                    <div className="chartLabel">{item.label}</div>
                    <div className="chartBarWrap">
                      <div
                        className="chartBar"
                        style={{ width: `${Math.round((item.value / maxResourceCount) * 100)}%` }}
                      />
                    </div>
                    <div className="chartValue">{item.value}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </section>

      <div className="adminDashboardLower">
        <section className="card" aria-label="Users by role">
          <h2>Users by role</h2>
          <div className="chart">
            {[
              { label: 'Students', value: stats.students },
              { label: 'Technicians', value: stats.technicians },
              { label: 'Lecturers', value: stats.lecturers },
              { label: 'Managers', value: stats.managers },
            ].map((item) => (
              <div className="chartRow" key={item.label}>
                <div className="chartLabel">{item.label}</div>
                <div className="chartBarWrap">
                  <div className="chartBar" style={{ width: `${Math.round((item.value / max) * 100)}%` }} />
                </div>
                <div className="chartValue">{loading ? '—' : item.value}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="card" aria-label="Shortcuts">
          <h2>Shortcuts</h2>
          <p className="muted" style={{ marginTop: 0, marginBottom: 10 }}>
            Jump to common admin tasks.
          </p>
          <div className="adminQuickLinks">
            <button type="button" className="adminQuickLink" onClick={() => navigate('/admin/all-users')}>
              All users
              <span>Accounts &amp; roles</span>
            </button>
            <button type="button" className="adminQuickLink" onClick={() => navigate('/admin/bookings')}>
              Bookings
              <span>Approve &amp; manage</span>
            </button>
            <button type="button" className="adminQuickLink" onClick={() => navigate('/admin/resources')}>
              Resources
              <span>View &amp; edit</span>
            </button>
          </div>
          <p className="muted" style={{ marginTop: 14, marginBottom: 0, fontSize: '0.88rem' }}>
            Create student and staff accounts with &quot;Add new user&quot;.
          </p>
        </section>
      </div>
    </div>
  )
}
