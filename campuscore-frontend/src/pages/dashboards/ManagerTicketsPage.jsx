import { useCallback, useEffect, useState } from 'react'
import { Trash2, X } from 'lucide-react'
import * as ticketService from '../../api/ticketService'
import TicketAttachmentGallery from '../../components/TicketAttachmentGallery.jsx'
import TicketRowPhotoThumbs from '../../components/TicketRowPhotoThumbs.jsx'

const STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'REJECTED']

/**
 * Manager maintenance list: view tickets and assign technicians from the table.
 */
export default function ManagerTicketsPage() {
  const [tickets, setTickets] = useState([])
  const [technicians, setTechnicians] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [statusFilter, setStatusFilter] = useState('')
  const [assigningId, setAssigningId] = useState(null)
  const [approvalBusyId, setApprovalBusyId] = useState(null)
  const [deleteBusyId, setDeleteBusyId] = useState(null)

  const [selected, setSelected] = useState(null)
  const [comments, setComments] = useState([])
  const [detailLoading, setDetailLoading] = useState(false)
  const [deleteConfirmTicket, setDeleteConfirmTicket] = useState(null)

  const loadTickets = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await ticketService.getTickets(statusFilter ? { status: statusFilter } : {})
      setTickets(Array.isArray(res.data) ? res.data : [])
    } catch (e) {
      setTickets([])
      setError(e?.response?.data?.message || e?.message || 'Failed to load tickets')
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    void loadTickets()
  }, [loadTickets])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const r = await ticketService.getTechnicians()
        if (!cancelled) setTechnicians(Array.isArray(r.data) ? r.data : [])
      } catch {
        if (!cancelled) setTechnicians([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!deleteConfirmTicket) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !deleteBusyId) setDeleteConfirmTicket(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [deleteConfirmTicket, deleteBusyId])

  const handleAssignChange = async (ticket, technicianUserId) => {
    const next = technicianUserId || ''
    const cur = ticket.assignedTo || ''
    if (next === cur) return
    setAssigningId(ticket.id)
    setError(null)
    try {
      const res = await ticketService.assignTicket(ticket.id, next)
      const updated = res.data
      setTickets((prev) => prev.map((x) => (x.id === ticket.id ? updated : x)))
      setSelected((prev) => (prev?.id === ticket.id ? updated : prev))
    } catch (e) {
      setError(e?.response?.data?.message || e?.message || 'Assignment failed')
    } finally {
      setAssigningId(null)
    }
  }

  const openDeleteConfirm = (ticket) => {
    setError(null)
    setDeleteConfirmTicket(ticket)
  }

  const closeDeleteConfirm = () => {
    if (deleteBusyId) return
    setDeleteConfirmTicket(null)
  }

  const confirmDeleteTicket = async () => {
    const ticket = deleteConfirmTicket
    if (!ticket?.id) return

    setDeleteBusyId(ticket.id)
    setError(null)
    try {
      await ticketService.deleteTicket(ticket.id)
      setTickets((prev) => prev.filter((x) => x.id !== ticket.id))
      setSelected((prev) => (prev?.id === ticket.id ? null : prev))
      setDeleteConfirmTicket(null)
    } catch (e) {
      setError(e?.response?.data?.message || e?.message || 'Delete failed')
    } finally {
      setDeleteBusyId(null)
    }
  }

  const handleManagerApproval = async (ticket, decision) => {
    if (ticket.status !== 'OPEN') return
    setApprovalBusyId(ticket.id)
    setError(null)
    try {
      const res = await ticketService.setManagerApproval(ticket.id, decision)
      const updated = res.data
      setTickets((prev) => prev.map((x) => (x.id === ticket.id ? updated : x)))
      setSelected((prev) => (prev?.id === ticket.id ? updated : prev))
    } catch (e) {
      setError(e?.response?.data?.message || e?.message || 'Approval update failed')
    } finally {
      setApprovalBusyId(null)
    }
  }

  const openDetail = async (ticket) => {
    setDetailLoading(true)
    try {
      const [full, c] = await Promise.all([
        ticketService.getTicketById(ticket.id),
        ticketService.getTicketComments(ticket.id),
      ])
      setSelected(full.data)
      setComments(Array.isArray(c.data) ? c.data : [])
    } catch {
      setSelected(ticket)
      setComments([])
    } finally {
      setDetailLoading(false)
    }
  }

  const closeDetail = useCallback(() => {
    setSelected(null)
    setComments([])
  }, [])

  return (
    <div className="technicianPageBlock techMaint managerTicketsPage">
      <div className="techMaintHeader">
        <div>
          <h1 className="homeTitle" style={{ marginTop: 0 }}>
            Maintenance tickets
          </h1>
          <p className="homeSubtitle">
            Use <strong>Approval</strong> for OPEN tickets (approve sends work in progress, reject closes the
            request). <strong>Assigned</strong> lists technicians with email.
          </p>
        </div>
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
        <button type="button" className="btn btnGhost" onClick={() => void loadTickets()}>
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
                  <th>Reported by</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Assigned</th>
                  <th>Photos</th>
                  <th>Approval</th>
                  <th>View</th>
                  <th aria-label="Delete" />
                </tr>
              </thead>
              <tbody>
                {tickets.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="techTicketEmpty">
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
                      <td>
                        <span className="techTicketReported" title="Who submitted the ticket">
                          {t.createdByName || t.createdBy || '—'}
                        </span>
                      </td>
                      <td>{t.category}</td>
                      <td>{t.priority}</td>
                      <td>
                        <span className={`techStatus techStatus--${t.status}`}>{t.status}</span>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <label className="techTicketAssignLabel">
                          <select
                            className="techTicketAssignSelect"
                            value={t.assignedTo || ''}
                            disabled={assigningId === t.id}
                            aria-label={`Assign ticket ${t.id}`}
                            onChange={(e) => void handleAssignChange(t, e.target.value)}
                          >
                            <option value="">— Unassigned —</option>
                            {technicians.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name} ({u.email || 'no email'})
                              </option>
                            ))}
                          </select>
                        </label>
                      </td>
                      <td className="techTicketTablePhotoCell" onClick={(e) => e.stopPropagation()}>
                        <TicketRowPhotoThumbs attachments={t.attachments} />
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        {t.status === 'OPEN' ? (
                          <div className="techTicketApprovalBtns">
                            <button
                              type="button"
                              className="btn btnPrimary techTicketApprovalBtn"
                              disabled={approvalBusyId === t.id}
                              onClick={() => void handleManagerApproval(t, 'APPROVE')}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="btn btnGhost techTicketApprovalBtn"
                              disabled={approvalBusyId === t.id}
                              onClick={() => void handleManagerApproval(t, 'REJECT')}
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="techTicketApprovalNA">—</span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btnGhost techTicketRowBtn"
                          onClick={() => void openDetail(t)}
                        >
                          View
                        </button>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="btn btnDanger btnWithIcon techTicketDeleteBtn"
                          title="Delete ticket"
                          aria-label={`Delete ticket ${t.id}`}
                          disabled={deleteBusyId === t.id}
                          onClick={() => openDeleteConfirm(t)}
                        >
                          <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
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
              <p className="techMaintMeta">
                <strong>Reported by</strong> {selected.createdByName || selected.createdBy || '—'}
              </p>
              <p className="techMaintMeta">
                <strong>Category</strong> {selected.category || '—'} · <strong>Priority</strong>{' '}
                {selected.priority || '—'}
              </p>
              {selected.resolutionNotes ? (
                <p className="techMaintMeta">
                  <strong>Resolution</strong> {selected.resolutionNotes}
                </p>
              ) : null}
              <p className="techMaintDesc">{selected.description}</p>

              <TicketAttachmentGallery attachments={selected.attachments} heading="Photos" />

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
            </div>
          ) : null}
        </div>
      )}

      {deleteConfirmTicket ? (
        <div
          className="adminModalOverlay adminDeleteUserOverlay managerTicketDeleteModalOverlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="manager-delete-ticket-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeDeleteConfirm()
          }}
        >
          <div className="adminModal adminModalConfirm managerTicketDeleteModalWrap">
            <section className="card adminModalCard adminDeleteUserModalCard">
              <h2 id="manager-delete-ticket-title" className="adminDeleteUserTitle">
                Delete ticket?
              </h2>
              <p className="managerTicketDeleteModalHint">This cannot be undone.</p>
              <p className="confirmDialogText">Delete this ticket permanently?</p>
              <p className="confirmDialogText managerTicketDeleteModalSummary">
                <strong>
                  {deleteConfirmTicket.resourceName || deleteConfirmTicket.resourceId || 'Ticket'}
                </strong>
                {' — '}
                <span>{deleteConfirmTicket.category || '—'}</span>
              </p>
              <p className="managerTicketDeleteModalIdRow">
                ID{' '}
                <span className="tableCellMono">{deleteConfirmTicket.id}</span>
              </p>
              <div className="confirmDialogActions">
                <button
                  type="button"
                  className="btn btnGhost adminDeleteUserCancelBtn"
                  onClick={closeDeleteConfirm}
                  disabled={deleteBusyId === deleteConfirmTicket.id}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btnDanger adminDeleteUserConfirmBtn"
                  onClick={() => void confirmDeleteTicket()}
                  disabled={deleteBusyId === deleteConfirmTicket.id}
                >
                  {deleteBusyId === deleteConfirmTicket.id ? 'Deleting…' : 'Delete ticket'}
                </button>
              </div>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  )
}
