import { useCallback, useEffect, useMemo, useState } from 'react'
import { X } from 'lucide-react'
import * as ticketService from '../../api/ticketService'
import * as resourceService from '../../api/resourceService'
import TicketAttachmentGallery from '../../components/TicketAttachmentGallery.jsx'
import TicketRowPhotoThumbs from '../../components/TicketRowPhotoThumbs.jsx'

/** Manager-approved, assigned to you: IN_PROGRESS → resolved → closed */
const STATUSES = ['IN_PROGRESS', 'RESOLVED', 'CLOSED']
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']

function nextStatusOptions(current) {
  switch (current) {
    case 'OPEN':
      return ['IN_PROGRESS', 'REJECTED']
    case 'IN_PROGRESS':
      return ['RESOLVED', 'REJECTED']
    case 'RESOLVED':
      return ['CLOSED']
    default:
      return []
  }
}

function extractResources(payload) {
  if (Array.isArray(payload?.content)) return payload.content
  if (Array.isArray(payload)) return payload
  return []
}

export default function TechnicianMaintenancePage() {
  const [tickets, setTickets] = useState([])
  const [technicians, setTechnicians] = useState([])
  const [resources, setResources] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [statusFilter, setStatusFilter] = useState('')

  const [createOpen, setCreateOpen] = useState(false)
  const [createFiles, setCreateFiles] = useState([])
  const [createForm, setCreateForm] = useState({
    resourceId: '',
    category: '',
    description: '',
    priority: 'MEDIUM',
  })
  const [createSubmitting, setCreateSubmitting] = useState(false)

  const [selected, setSelected] = useState(null)
  const [comments, setComments] = useState([])
  const [commentText, setCommentText] = useState('')
  const [nextStatus, setNextStatus] = useState('')
  const [resolutionNotes, setResolutionNotes] = useState('')
  const [assignUserId, setAssignUserId] = useState('')
  const [detailLoading, setDetailLoading] = useState(false)
  const [quickBusyId, setQuickBusyId] = useState(null)

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [tR, techR, rR] = await Promise.allSettled([
        ticketService.getAssignedToMeTickets(statusFilter ? { status: statusFilter } : {}),
        ticketService.getTechnicians(),
        resourceService.getAllResources({ page: 0, size: 200, sort: 'asc' }),
      ])
      if (tR.status === 'fulfilled') {
        setTickets(Array.isArray(tR.value.data) ? tR.value.data : [])
      } else {
        setTickets([])
        const m = tR.reason?.response?.data?.message || tR.reason?.message
        if (m) setError(m)
      }
      if (techR.status === 'fulfilled') {
        setTechnicians(Array.isArray(techR.value.data) ? techR.value.data : [])
      } else {
        setTechnicians([])
      }
      if (rR.status === 'fulfilled') {
        setResources(extractResources(rR.value.data))
      } else {
        setResources([])
      }
    } catch (e) {
      setError(e?.response?.data?.message || e?.message || 'Failed to load maintenance data')
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const refreshTicket = useCallback(async (id) => {
    const res = await ticketService.getTicketById(id)
    const t = res.data
    setTickets((prev) => prev.map((x) => (x.id === id ? t : x)))
    setSelected((prev) => (prev?.id === id ? t : prev))
    return t
  }, [])

  const openDetail = async (ticket) => {
    setDetailLoading(true)
    let full = ticket
    try {
      const res = await ticketService.getTicketById(ticket.id)
      full = res.data
    } catch {
      // keep list row
    }
    setSelected(full)
    setResolutionNotes(full.resolutionNotes || '')
    setAssignUserId(full.assignedTo || '')
    const opts = nextStatusOptions(full.status)
    setNextStatus(opts[0] || '')
    try {
      const c = await ticketService.getTicketComments(ticket.id)
      setComments(Array.isArray(c.data) ? c.data : [])
    } catch {
      setComments([])
    } finally {
      setDetailLoading(false)
    }
  }

  const closeDetail = useCallback(() => {
    setSelected(null)
    setComments([])
    setCommentText('')
  }, [])

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!createForm.resourceId || !createForm.category.trim() || !createForm.description.trim()) return
    setCreateSubmitting(true)
    setError(null)
    try {
      const fd = new FormData()
      fd.append('resourceId', createForm.resourceId)
      fd.append('category', createForm.category.trim())
      fd.append('description', createForm.description.trim())
      fd.append('priority', createForm.priority)
      createFiles.slice(0, 3).forEach((f) => fd.append('images', f))
      await ticketService.createTicketForm(fd)
      setCreateOpen(false)
      setCreateFiles([])
      setCreateForm({ resourceId: '', category: '', description: '', priority: 'MEDIUM' })
      await loadAll()
    } catch (err) {
      const data = err?.response?.data
      const msg = (typeof data?.message === 'string' && data.message) || err?.message || 'Create failed'
      setError(msg)
    } finally {
      setCreateSubmitting(false)
    }
  }

  const applyStatus = async () => {
    if (!selected || !nextStatus) return
    try {
      await ticketService.updateTicketStatus(selected.id, {
        status: nextStatus,
        resolutionNotes: resolutionNotes.trim() || undefined,
      })
      await refreshTicket(selected.id)
      const t = await ticketService.getTicketById(selected.id)
      setSelected(t.data)
      setComments((await ticketService.getTicketComments(selected.id)).data || [])
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Status update failed')
    }
  }

  const saveResolution = async () => {
    if (!selected) return
    try {
      await ticketService.updateTicketResolution(selected.id, { resolutionNotes: resolutionNotes.trim() })
      await refreshTicket(selected.id)
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Save failed')
    }
  }

  const applyAssign = async () => {
    if (!selected || !assignUserId) return
    try {
      await ticketService.assignTicket(selected.id, assignUserId)
      await refreshTicket(selected.id)
      const t = await ticketService.getTicketById(selected.id)
      setSelected(t.data)
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Assign failed')
    }
  }

  const quickRowStatus = async (ticket, status) => {
    setError(null)
    setQuickBusyId(ticket.id)
    try {
      await ticketService.updateTicketStatus(ticket.id, { status })
      if (status === 'REJECTED') {
        if (selected?.id === ticket.id) {
          setSelected(null)
          setComments([])
        }
        setTickets((prev) => prev.filter((x) => x.id !== ticket.id))
        return
      }
      await refreshTicket(ticket.id)
      if (selected?.id === ticket.id) {
        const u = await ticketService.getTicketById(ticket.id)
        const t = u.data
        setSelected(t)
        const opts = nextStatusOptions(t.status)
        setNextStatus(opts[0] || '')
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Status update failed')
    } finally {
      setQuickBusyId(null)
    }
  }

  const postComment = async () => {
    if (!selected || !commentText.trim()) return
    try {
      await ticketService.addTicketComment(selected.id, commentText.trim())
      setCommentText('')
      const c = await ticketService.getTicketComments(selected.id)
      setComments(Array.isArray(c.data) ? c.data : [])
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Comment failed')
    }
  }

  const statusOptionsForSelected = useMemo(
    () => (selected ? nextStatusOptions(selected.status) : []),
    [selected],
  )

  return (
    <div className="technicianPageBlock techMaint technicianMaintenancePage">
      <div className="techMaintHeader">
        <div>
          <h1 className="homeTitle" style={{ marginTop: 0 }}>
            Maintenance
          </h1>
          <p className="homeSubtitle">
            Work orders your manager has approved and assigned to you (not the full campus queue).
          </p>
        </div>
        <button type="button" className="btn btnPrimary techMaintNewBtn" onClick={() => setCreateOpen(true)}>
          New ticket
        </button>
      </div>

      {error ? (
        <p className="techMaintError" role="alert">
          {error}
        </p>
      ) : null}

      <div className="techMaintToolbar card">
        <label className="techMaintFilter">
          Status filter
          <select
            value={statusFilter}
            onChange={(e) => {
              setError(null)
              setStatusFilter(e.target.value)
            }}
          >
            <option value="">All</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn btnGhost" onClick={() => void loadAll()}>
          Refresh
        </button>
      </div>

      {loading ? (
        <p className="homeSubtitle">Loading tickets…</p>
      ) : (
        <div className="techMaintGrid techMaintGrid--stacked">
          <div className="card techMaintTableWrap techMaintTableWrap--full">
            <table className="techTicketTable">
              <thead>
                <tr>
                  <th>Resource</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>In progress</th>
                  <th>Assigned</th>
                  <th>Photos</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {tickets.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="techTicketEmpty">
                      No tickets match this filter.
                    </td>
                  </tr>
                ) : (
                  tickets.map((t) => (
                    <tr
                      key={t.id}
                      className={selected?.id === t.id ? 'isSelected' : ''}
                    >
                      <td>{t.resourceName || t.resourceId}</td>
                      <td>{t.category}</td>
                      <td>{t.priority}</td>
                      <td>
                        {t.status === 'IN_PROGRESS' ? (
                          <div className="techTicketApprovalBtns techTicketRowQuick" role="group" aria-label="In progress actions">
                            <button
                              type="button"
                              className="btn btnPrimary techTicketApprovalBtn"
                              disabled={quickBusyId === t.id}
                              onClick={() => void quickRowStatus(t, 'RESOLVED')}
                            >
                              RESOLVED
                            </button>
                            <button
                              type="button"
                              className="btn btnGhost techTicketApprovalBtn"
                              disabled={quickBusyId === t.id}
                              onClick={() => void quickRowStatus(t, 'REJECTED')}
                            >
                              REJECT
                            </button>
                          </div>
                        ) : (
                          <span className="techTicketApprovalNA">—</span>
                        )}
                      </td>
                      <td>{t.assignedToName || '—'}</td>
                      <td className="techTicketTablePhotoCell" onClick={(e) => e.stopPropagation()}>
                        <TicketRowPhotoThumbs attachments={t.attachments} />
                      </td>
                      <td>
                        <button type="button" className="btn btnGhost techTicketRowBtn" onClick={() => void openDetail(t)}>
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {selected ? (
            <div className="card techMaintDetail">
              <div className="techMaintDetailHeader">
                <h2>Ticket detail</h2>
                <button
                  type="button"
                  className="techMaintDetailClose"
                  onClick={closeDetail}
                  aria-label="Close ticket detail"
                  title="Close"
                >
                  <X size={20} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
              <p className="techMaintMeta">
                <strong>ID</strong> {selected.id}
              </p>
              <p className="techMaintDesc">{selected.description}</p>

              <TicketAttachmentGallery attachments={selected.attachments} heading="Photos" />

              {statusOptionsForSelected.length > 0 ? (
                <div className="techMaintRow">
                  <label>
                    New status
                    <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                      {statusOptionsForSelected.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button type="button" className="btn btnPrimary" onClick={() => void applyStatus()}>
                    Update status
                  </button>
                </div>
              ) : null}

              <label className="techMaintBlock">
                Resolution notes
                <textarea
                  rows={3}
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="What was done, parts used, follow-up…"
                />
              </label>
              <div className="techMaintRow">
                <button type="button" className="btn" onClick={() => void saveResolution()}>
                  Save notes
                </button>
              </div>

              <div className="techMaintRow">
                <label>
                  Assign technician
                  <select value={assignUserId} onChange={(e) => setAssignUserId(e.target.value)}>
                    <option value="">Select…</option>
                    {technicians.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.email})
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" className="btn" onClick={() => void applyAssign()}>
                  Assign
                </button>
              </div>

              <h3>Comments {detailLoading ? '…' : ''}</h3>
              <ul className="techCommentList">
                {comments.map((c) => (
                  <li key={c.id}>
                    <div className="techCommentTop">
                      <strong>{c.authorName || 'User'}</strong>
                      <span>{c.createdAt ? new Date(c.createdAt).toLocaleString() : ''}</span>
                    </div>
                    <p>{c.body}</p>
                  </li>
                ))}
              </ul>
              <div className="techMaintCommentAdd">
                <textarea
                  rows={2}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Add a comment…"
                />
                <button type="button" className="btn btnPrimary" onClick={() => void postComment()}>
                  Add comment
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {createOpen ? (
        <div className="techMaintModalOverlay" role="dialog" aria-modal="true" aria-label="New ticket">
          <div className="card techMaintModal">
            <h2>New maintenance ticket</h2>
            <form onSubmit={handleCreate} className="techMaintForm">
              <label>
                Resource
                <select
                  required
                  value={createForm.resourceId}
                  onChange={(e) => setCreateForm((f) => ({ ...f, resourceId: e.target.value }))}
                >
                  <option value="">Select…</option>
                  {resources.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} — {r.type}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Category
                <input
                  required
                  value={createForm.category}
                  onChange={(e) => setCreateForm((f) => ({ ...f, category: e.target.value }))}
                  placeholder="e.g. HVAC, Electrical"
                />
              </label>
              <label>
                Description
                <textarea
                  required
                  rows={4}
                  value={createForm.description}
                  onChange={(e) => setCreateForm((f) => ({ ...f, description: e.target.value }))}
                />
              </label>
              <label>
                Priority
                <select
                  value={createForm.priority}
                  onChange={(e) => setCreateForm((f) => ({ ...f, priority: e.target.value }))}
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Images (optional, max 3)
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => setCreateFiles(Array.from(e.target.files || []).slice(0, 3))}
                />
              </label>
              <div className="techMaintModalActions">
                <button type="button" className="btn btnGhost" onClick={() => setCreateOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btnPrimary" disabled={createSubmitting}>
                  {createSubmitting ? 'Creating…' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  )
}
