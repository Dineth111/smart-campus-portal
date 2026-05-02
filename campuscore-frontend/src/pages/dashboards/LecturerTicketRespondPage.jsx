import { useCallback, useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import * as ticketService from '../../api/ticketService'

function managerApprovalLabel(status) {
  switch (status) {
    case 'OPEN':
      return { text: 'Pending', hint: 'Awaiting manager review' }
    case 'REJECTED':
      return { text: 'Rejected', hint: 'Manager did not approve work' }
    case 'DELETED':
      return { text: 'Removed', hint: 'Removed from the manager list; your record is kept here' }
    case 'IN_PROGRESS':
    case 'RESOLVED':
    case 'CLOSED':
      return { text: 'Approved', hint: 'Manager approved for maintenance' }
    default:
      return { text: '—', hint: '' }
  }
}

function technicianResponseLabel(t) {
  const { status, assignedToName, assignedTo } = t
  if (status === 'DELETED') {
    return { text: '—', sub: 'No further action on a removed ticket' }
  }
  if (status === 'OPEN' || status === 'REJECTED') {
    return { text: '—', sub: 'No technician work yet' }
  }
  const name = assignedToName || assignedTo || null
  switch (status) {
    case 'IN_PROGRESS':
      return {
        text: name ? `In progress · ${name}` : 'Pending assignment',
        sub: name ? 'Technician is working the ticket' : 'Approved — waiting for a technician',
      }
    case 'RESOLVED':
      return {
        text: name ? `Resolved · ${name}` : 'Resolved',
        sub: 'Work completed; may be closing',
      }
    case 'CLOSED':
      return {
        text: name ? `Closed · ${name}` : 'Closed',
        sub: 'Ticket completed',
      }
    default:
      return { text: '—', sub: '' }
  }
}

export default function LecturerTicketRespondPage() {
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [deleteBusyId, setDeleteBusyId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await ticketService.getMyTickets()
      setTickets(Array.isArray(res.data) ? res.data : [])
    } catch (e) {
      setTickets([])
      setError(e?.response?.data?.message || e?.message || 'Could not load your tickets')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const handleDelete = async (ticket) => {
    if (
      !window.confirm(
        `Delete this ticket permanently?\n\n${ticket.resourceName || 'Ticket'} — ${ticket.category || ''} (${ticket.id})`,
      )
    ) {
      return
    }
    setDeleteBusyId(ticket.id)
    setError(null)
    try {
      await ticketService.deleteTicket(ticket.id)
      setTickets((prev) => prev.filter((x) => x.id !== ticket.id))
    } catch (e) {
      setError(e?.response?.data?.message || e?.message || 'Delete failed')
    } finally {
      setDeleteBusyId(null)
    }
  }

  return (
    <div className="lecturerProWrap lecturerTicketRespondPage">
      <header className="lecturerTicketRespondHeader">
        <h1 className="lecturerProTitle" style={{ marginTop: 0 }}>
          Ticket respond
        </h1>
        <p className="lecturerProSub">
          Track <strong>manager approval</strong> of your maintenance requests and{' '}
          <strong>technician progress</strong> (assignment and work status).
        </p>
        <button type="button" className="btn btnPrimary" onClick={() => void load()}>
          Refresh
        </button>
      </header>

      {error ? (
        <p className="techMaintError" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="lecturerProSub">Loading your tickets…</p>
      ) : (
        <div className="card lecturerTicketRespondCard">
          <div className="lecturerTicketRespondTableWrap">
            <table className="lecturerTicketRespondTable">
              <thead>
                <tr>
                  <th>Resource</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Manager approval</th>
                  <th>Technician</th>
                  <th className="lecturerTicketRespondActionsTh" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {tickets.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="lecturerTicketRespondEmpty">
                      You have not submitted any tickets yet. Use <strong>Add Ticket</strong> to report an issue.
                    </td>
                  </tr>
                ) : (
                  tickets.map((t) => {
                    const mgr = managerApprovalLabel(t.status)
                    const tech = technicianResponseLabel(t)
                    return (
                      <tr key={t.id}>
                        <td>{t.resourceName || t.resourceId || '—'}</td>
                        <td>{t.category || '—'}</td>
                        <td>{t.priority || '—'}</td>
                        <td>
                          <span className={`lecturerTicketStatus lecturerTicketStatus--${t.status}`}>
                            {t.status}
                          </span>
                        </td>
                        <td>
                          <span className="lecturerTicketRespondCell" title={mgr.hint}>
                            {mgr.text}
                          </span>
                        </td>
                        <td>
                          <span className="lecturerTicketRespondCell" title={tech.sub}>
                            {tech.text}
                          </span>
                        </td>
                        <td className="lecturerTicketRespondActions">
                          <button
                            type="button"
                            className="btn btnDanger btnWithIcon lecturerTicketRespondDeleteBtn"
                            title="Delete this ticket"
                            aria-label={`Delete ticket ${t.id}`}
                            disabled={deleteBusyId === t.id}
                            onClick={() => void handleDelete(t)}
                          >
                            <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
