import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import interactionPlugin from '@fullcalendar/interaction'
import { FileDown } from 'lucide-react'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { useAuth } from '../auth/AuthContext'
import { normalizeRole, Roles } from '../auth/roles'
import * as bookingService from '../api/bookingService'
import RequestBookingModal from './RequestBookingModal'

const STATUS_TABS = ['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']

function getActionErrorMessage(err, fallbackMessage) {
  const status = err?.response?.status
  if (status === 403) {
    return 'You are not authorized to perform this action.'
  }
  return err?.response?.data?.message || err?.message || fallbackMessage
}

function statusClassName(status) {
  switch (status) {
    case 'PENDING':
      return 'statusBadge statusPending'
    case 'APPROVED':
      return 'statusBadge statusApproved'
    case 'REJECTED':
      return 'statusBadge statusRejected'
    case 'CANCELLED':
      return 'statusBadge statusCancelled'
    default:
      return 'statusBadge'
  }
}

function toDateTime(date, time) {
  if (!date || !time) return null
  return `${date}T${time}`
}

function normalizeDateFromCalendar(dateStr) {
  if (!dateStr) return null
  return String(dateStr).slice(0, 10)
}

function addDays(baseDate, days) {
  const d = new Date(baseDate)
  d.setDate(d.getDate() + days)
  return d
}

function toIsoDate(date) {
  const d = new Date(date)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function calendarEventClassName(status) {
  switch (status) {
    case 'PENDING':
      return 'calendarEventPending'
    case 'APPROVED':
      return 'calendarEventApproved'
    case 'REJECTED':
      return 'calendarEventRejected'
    case 'CANCELLED':
      return 'calendarEventCancelled'
    default:
      return 'calendarEventDefault'
  }
}

function formatBookingDate(value) {
  if (!value) return '-'
  const parsed = new Date(`${value}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return String(value)
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
  }).format(parsed)
}

function formatBookingTimeRange(startTime, endTime) {
  return `${startTime || '-'} - ${endTime || '-'}`
}

function getBookingNote(booking) {
  const note = booking?.rejectionReason ?? booking?.note ?? booking?.remarks ?? ''
  return String(note).trim()
}

function exportBookingsPdf({ rows, isAdminView, activeStatus, search }) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const margin = 40
  let cursorY = 44

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.text('CampusCore Bookings Report', margin, cursorY)

  cursorY += 18
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(90, 90, 90)
  doc.text(`Generated ${new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date())}`, margin, cursorY)
  doc.text(
    `View: ${isAdminView ? 'Admin bookings' : 'My bookings'} | Status: ${activeStatus} | Search: ${search || 'All'}`,
    margin,
    cursorY + 14,
  )
  doc.setTextColor(0, 0, 0)

  autoTable(doc, {
    startY: cursorY + 28,
    margin: { left: margin, right: margin },
    head: [
      isAdminView
        ? ['Resource', 'Date', 'Time', 'Attendees', 'Purpose', 'Note', 'Status', 'Requested By']
        : ['Resource', 'Date', 'Time', 'Attendees', 'Purpose', 'Note', 'Status'],
    ],
    body: rows.length
      ? rows.map((booking) =>
          isAdminView
            ? [
                booking?.resourceName || '-',
                formatBookingDate(booking?.date),
                formatBookingTimeRange(booking?.startTime, booking?.endTime),
                String(booking?.expectedAttendees ?? '-'),
                booking?.purpose || '-',
                getBookingNote(booking) || '-',
                booking?.status || '-',
                booking?.userName || '-',
              ]
            : [
                booking?.resourceName || '-',
                formatBookingDate(booking?.date),
                formatBookingTimeRange(booking?.startTime, booking?.endTime),
                String(booking?.expectedAttendees ?? '-'),
                booking?.purpose || '-',
                getBookingNote(booking) || '-',
                booking?.status || '-',
              ],
        )
      : [[{ content: 'No bookings found', colSpan: isAdminView ? 8 : 7, styles: { halign: 'center' } }]],
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 4, valign: 'middle' },
    headStyles: { fillColor: [25, 115, 111] },
    alternateRowStyles: { fillColor: [248, 250, 250] },
  })

  doc.save(`campuscore-bookings-${new Date().toISOString().slice(0, 10)}.pdf`)
}

function EyeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16">
      <path
        fill="currentColor"
        d="M12 5c5.6 0 9.66 4.27 10.82 6.11a1.5 1.5 0 0 1 0 1.78C21.66 14.73 17.6 19 12 19S2.34 14.73 1.18 12.89a1.5 1.5 0 0 1 0-1.78C2.34 9.27 6.4 5 12 5Zm0 2C7.56 7 4.1 10.3 3.1 12c1 1.7 4.46 5 8.9 5s7.9-3.3 8.9-5c-1-1.7-4.46-5-8.9-5Zm0 2.25A2.75 2.75 0 1 1 9.25 12 2.75 2.75 0 0 1 12 9.25Zm0 1.5A1.25 1.25 0 1 0 13.25 12 1.25 1.25 0 0 0 12 10.75Z"
      />
    </svg>
  )
}

export default function BookingsPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()

  const mountedRef = useRef(false)
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState('')
  const [activeStatus, setActiveStatus] = useState('ALL')
  const [displayMode, setDisplayMode] = useState(() =>
    location?.state?.displayMode === 'CALENDAR' ? 'CALENDAR' : 'TABLE',
  )
  const [showRequestModal, setShowRequestModal] = useState(false)
  const [calendarSelectedDate, setCalendarSelectedDate] = useState(null)
  /** ISO date (yyyy-mm-dd) when user clicks a day that has bookings — day list popup */
  const [calendarDayModalDate, setCalendarDayModalDate] = useState(null)
  /** Single booking when user clicks a calendar event — detail popup */
  const [calendarEventModalBooking, setCalendarEventModalBooking] = useState(null)
  const [viewNoteForBooking, setViewNoteForBooking] = useState(null)
  const [selectedDetailsBooking, setSelectedDetailsBooking] = useState(null)

  const preselectedResourceId = location?.state?.preselectedResourceId
  const successMessage = location?.state?.message
  const isAdminBookingsRoute = location?.pathname?.startsWith('/admin')

  useEffect(() => {
    if (location?.state?.displayMode === 'CALENDAR') {
      setDisplayMode('CALENDAR')
    }
  }, [location?.state?.displayMode])

  const normalizedRoles = useMemo(
    () => (user?.roles ?? []).map(normalizeRole).filter(Boolean),
    [user],
  )

  const isAdmin = useMemo(() => normalizedRoles.includes(Roles.ADMIN), [normalizedRoles])
  const isLecturer = useMemo(() => normalizedRoles.includes(Roles.LECTURER), [normalizedRoles])
  const isAdminView = isAdmin && isAdminBookingsRoute
  const isLecturerBookingsRoute = useMemo(
    () => isLecturer && location.pathname.startsWith('/lecturer/bookings'),
    [isLecturer, location.pathname],
  )

  const loadBookings = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      let response
      if (isAdminView) {
        response = await bookingService.getAllBookings()
      } else {
        response = await bookingService.getMyBookings()
      }

      if (!mountedRef.current) return
      const payload = response?.data
      const items = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.content)
          ? payload.content
          : []
      setBookings(items)
    } catch (err) {
      if (!mountedRef.current) return
      const msg = err?.response?.data?.message || err?.message || 'Failed to load bookings'
      setError(msg)
      setBookings([])
    } finally {
      if (mountedRef.current) setLoading(false)
    }
  }, [isAdminView])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!mountedRef.current) return
    loadBookings()
  }, [loadBookings])

  useEffect(() => {
    if (preselectedResourceId) {
      setShowRequestModal(true)
    }
  }, [preselectedResourceId])

  const filteredRows = useMemo(() => {
    const searchText = search.trim().toLowerCase()
    return (bookings ?? [])
      .filter((booking) => (activeStatus === 'ALL' ? true : booking?.status === activeStatus))
      .filter((booking) => {
        if (!searchText) return true
        const name = String(booking?.resourceName ?? '').toLowerCase()
        const purpose = String(booking?.purpose ?? '').toLowerCase()
        return name.includes(searchText) || purpose.includes(searchText)
      })
  }, [bookings, activeStatus, search])

  const calendarEvents = useMemo(() => {
    const events = filteredRows
      .map((booking) => {
        const start = toDateTime(booking?.date, booking?.startTime)
        const end = toDateTime(booking?.date, booking?.endTime)
        if (!start || !end) return null

        return {
          id: booking.id,
          title: `${booking?.resourceName || 'Resource'} - ${booking?.purpose || 'Booking'}`,
          start,
          end,
          classNames: [calendarEventClassName(booking?.status)],
          extendedProps: { booking },
        }
      })
      .filter(Boolean)

    // Dummy calendar data for lecturer demo (only when no real bookings exist).
    if (events.length === 0 && isLecturer && location?.pathname?.startsWith('/lecturer/bookings')) {
      const base = new Date()
      const d1 = toIsoDate(addDays(base, 1))
      const d2 = toIsoDate(addDays(base, 3))
      const d3 = toIsoDate(addDays(base, 6))

      return [
        {
          id: 'demo-1',
          title: 'Sample: Lecture preparation',
          start: `${d1}T09:00`,
          end: `${d1}T10:00`,
          classNames: ['calendarEventApproved'],
          extendedProps: { booking: null },
        },
        {
          id: 'demo-2',
          title: 'Sample: Lab session',
          start: `${d2}T13:00`,
          end: `${d2}T15:00`,
          classNames: ['calendarEventPending'],
          extendedProps: { booking: null },
        },
        {
          id: 'demo-3',
          title: 'Sample: Seminar',
          start: `${d3}T11:30`,
          end: `${d3}T12:30`,
          classNames: ['calendarEventApproved'],
          extendedProps: { booking: null },
        },
      ]
    }

    return events
  }, [filteredRows, isLecturer, location?.pathname])

  const bookingsOnCalendarDay = useMemo(() => {
    if (!calendarDayModalDate) return []
    return filteredRows.filter((b) => b?.date === calendarDayModalDate)
  }, [filteredRows, calendarDayModalDate])

  useEffect(() => {
    if (!calendarEventModalBooking?.id) return
    const stillVisible = filteredRows.some((item) => item?.id === calendarEventModalBooking.id)
    if (!stillVisible) {
      setCalendarEventModalBooking(null)
    }
  }, [filteredRows, calendarEventModalBooking])

  useEffect(() => {
    if (!calendarDayModalDate) return
    const hasAny = filteredRows.some((b) => b?.date === calendarDayModalDate)
    if (!hasAny) {
      setCalendarDayModalDate(null)
    }
  }, [filteredRows, calendarDayModalDate])

  async function onApprove(id) {
    if (!id) return
    setError(null)
    try {
      await bookingService.approveBooking(id)
      await loadBookings()
    } catch (err) {
      const msg = getActionErrorMessage(err, 'Failed to approve booking')
      setError(msg)
    }
  }

  async function onReject(id) {
    if (!id) return
    const reason = window.prompt('Enter rejection note (required):') ?? ''
    if (!reason.trim()) {
      setError('Rejection note is required.')
      return
    }
    setError(null)
    try {
      await bookingService.rejectBooking(id, reason)
      await loadBookings()
    } catch (err) {
      const msg = getActionErrorMessage(err, 'Failed to reject booking')
      setError(msg)
    }
  }

  async function onCancel(id, requireReason = false) {
    if (!id) return

    let reason = undefined
    if (requireReason) {
      const input = window.prompt('Enter cancellation note (required):') ?? ''
      if (!input.trim()) {
        setError('Cancellation note is required.')
        return
      }
      reason = input.trim()
    }

    const ok = window.confirm(
      requireReason
        ? `Cancel this booking?\nNote: ${reason}`
        : 'Cancel this booking?',
    )
    if (!ok) return

    setError(null)
    try {
      await bookingService.cancelBooking(id, reason)
      await loadBookings()
    } catch (err) {
      const msg = getActionErrorMessage(err, 'Failed to cancel booking')
      setError(msg)
    }
  }

  const gridStyle = {
    gridTemplateColumns: isAdminView
      ? '1.5fr 0.9fr 1fr 0.9fr 1.7fr 1fr 1.2fr minmax(200px, 1.8fr)'
      : '1.5fr 0.95fr 0.95fr 0.75fr 1.6fr 0.95fr minmax(220px, 1.5fr)',
  }

  const handleExportPdf = () => {
    if (!isAdminView) return
    exportBookingsPdf({
      rows: filteredRows,
      isAdminView: true,
      activeStatus,
      search,
    })
  }

  const pageSubtitle = isAdminView
    ? 'Manage booking requests and approvals. Export PDF uses the current filters.'
    : isLecturerBookingsRoute
      ? 'Your booking requests: filter, table or calendar view.'
      : 'View and request campus resource bookings.'

  const bookingsContent = (
    <div className="page">
      <header className="pageHeader">
        <div className="pageHeaderRow">
          <div className="pageHeaderTitleGroup">
            <h1 className="pageTitle">Bookings</h1>
            <p className="pageSub">{pageSubtitle}</p>
          </div>
          <div className="pageHeaderActions bookingsPageHeaderActions">
            {isAdminView ? (
              <div className="formActions bookingsActionBar" style={{ flexWrap: 'wrap' }}>
                <button
                  className="btn btnPrimary"
                  type="button"
                  disabled
                  title="Admin page shows all bookings"
                >
                  All Bookings
                </button>
                <button
                  className="btn btnGhost btnWithIcon"
                  type="button"
                  onClick={handleExportPdf}
                  title="Export current list to PDF (admin only)"
                >
                  <FileDown size={18} strokeWidth={1.75} aria-hidden />
                  Export PDF
                </button>
              </div>
            ) : isLecturerBookingsRoute ? (
              <div className="formActions bookingsActionBar" style={{ flexWrap: 'wrap' }}>
                <button
                  className="btn btnPrimary"
                  type="button"
                  disabled
                  title="This page lists your own bookings"
                >
                  My Bookings
                </button>
              </div>
            ) : null}
            <button
              className="btn btnPrimary"
              type="button"
              onClick={() => {
                setCalendarSelectedDate(null)
                setShowRequestModal(true)
              }}
            >
              + Request Booking
            </button>
          </div>
        </div>
      </header>

      {successMessage ? <div className="success">{successMessage}</div> : null}

      <section className="card" style={{ marginBottom: 14 }}>
        <form
          className="formGrid"
          onSubmit={(event) => {
            event.preventDefault()
          }}
        >
          <label className="field">
            <span className="label">Search</span>
            <input
              className="input"
              placeholder="Search by resource or purpose"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>

          <div className="bookingsFilterBar">
            <div className="formActions" style={{ flexWrap: 'wrap' }}>
              {STATUS_TABS.map((status) => (
                <button
                  key={status}
                  className={status === activeStatus ? 'btn btnPrimary' : 'btn'}
                  type="button"
                  onClick={() => setActiveStatus(status)}
                >
                  {status === 'ALL'
                    ? 'All'
                    : status.charAt(0).toUpperCase() + status.slice(1).toLowerCase()}
                </button>
              ))}
            </div>

            <div className="formActions" style={{ flexWrap: 'wrap' }}>
              <button
                className={displayMode === 'TABLE' ? 'btn btnPrimary' : 'btn'}
                type="button"
                onClick={() => setDisplayMode('TABLE')}
              >
                Table View
              </button>
              <button
                className={displayMode === 'CALENDAR' ? 'btn btnPrimary' : 'btn'}
                type="button"
                onClick={() => setDisplayMode('CALENDAR')}
              >
                Calendar View
              </button>
            </div>
          </div>
        </form>
      </section>

      <section className="card">
        {loading ? (
          <div className="resourceState resourceStateLoading" role="status" aria-live="polite">
            <span className="resourceSpinner" aria-hidden="true" />
            <span className="resourceStateText muted">Loading bookings...</span>
          </div>
        ) : error ? (
          <div className="resourceState resourceStateError error" role="alert">
            <div>{error}</div>
            <div className="formActions" style={{ marginTop: 10 }}>
              <button className="btn" type="button" onClick={loadBookings}>
                Retry
              </button>
            </div>
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="resourceState resourceStateEmpty muted">No bookings found.</div>
        ) : displayMode === 'CALENDAR' ? (
          <div className="bookingsCalendarWrap">
            <FullCalendar
              plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
              initialView="dayGridMonth"
              headerToolbar={{
                left: 'prev,next today',
                center: 'title',
                right: 'dayGridMonth,timeGridWeek,timeGridDay',
              }}
              events={calendarEvents}
              eventClick={(info) => {
                const booking = info?.event?.extendedProps?.booking
                setCalendarDayModalDate(null)
                setCalendarEventModalBooking(booking ?? null)
              }}
              dateClick={(info) => {
                const d = normalizeDateFromCalendar(info?.dateStr)
                setCalendarEventModalBooking(null)
                setCalendarSelectedDate(d)
                const onDay = filteredRows.filter((b) => b?.date === d)
                if (onDay.length > 0) {
                  setCalendarDayModalDate(d)
                } else {
                  setCalendarDayModalDate(null)
                  setShowRequestModal(true)
                }
              }}
              height="auto"
            />

            <div className="muted" style={{ marginTop: 10 }}>
              Click a date with bookings to see them in a popup. Click an event for one booking. Click an
              empty date to request a booking.
            </div>
          </div>
        ) : (
          <div className="table">
            <div className="tableHead" style={gridStyle}>
              <div>Resource</div>
              <div>Date</div>
              <div>Time</div>
              <div>Attendees</div>
              <div>Purpose</div>
              <div>Status</div>
              {isAdminView ? <div>Requested By</div> : null}
              <div>Actions</div>
            </div>

            {filteredRows.map((booking) => {
              const canAdminAct = isAdminView && booking?.status === 'PENDING'
              const canAdminCancel =
                isAdminView && (booking?.status === 'PENDING' || booking?.status === 'APPROVED')
              const canUserCancel =
                !isAdminView && (booking?.status === 'PENDING' || booking?.status === 'APPROVED')
              const note = getBookingNote(booking)

              return (
                <div className="tableRow" style={gridStyle} key={booking.id}>
                  <div className="tableCellStrong">{booking?.resourceName || '-'}</div>
                  <div className="tableCell">{booking?.date || '-'}</div>
                  <div className="tableCellMono">{`${booking?.startTime || '-'} - ${booking?.endTime || '-'}`}</div>
                  <div className="tableCellMono">{booking?.expectedAttendees ?? '-'}</div>
                  <div className="tableCell">{booking?.purpose || '-'}</div>
                  <div className="tableCell">
                    <span className={statusClassName(booking?.status)}>{booking?.status || '-'}</span>
                  </div>
                  {isAdminView ? <div className="tableCell">{booking?.userName || '-'}</div> : null}
                  <div className="tableCell bookingsTableActionsCell">
                    <div className="bookingsActions">
                      <button
                        className="btn bookingsActionBtn bookingsActionView"
                        type="button"
                        onClick={() => {
                          setViewNoteForBooking(null)
                          setSelectedDetailsBooking(booking)
                        }}
                        title="View full booking details"
                        aria-label="View full booking details"
                      >
                        <EyeIcon />
                      </button>

                      {note ? (
                        <button
                          className="btn bookingsActionBtn bookingsActionNote"
                          type="button"
                          onClick={() => {
                            setSelectedDetailsBooking(null)
                            setViewNoteForBooking(booking)
                          }}
                        >
                          View note
                        </button>
                      ) : null}

                      {canAdminAct ? (
                        <>
                          <button
                            className="btn bookingsActionBtn bookingsActionApprove"
                            type="button"
                            onClick={() => onApprove(booking.id)}
                          >
                            Approve
                          </button>
                          <button
                            className="btn bookingsActionBtn bookingsActionReject"
                            type="button"
                            onClick={() => onReject(booking.id)}
                          >
                            Reject
                          </button>
                        </>
                      ) : null}

                      {canUserCancel ? (
                        <button
                          className="btn bookingsActionBtn bookingsActionCancel"
                          type="button"
                          onClick={() => onCancel(booking.id, false)}
                        >
                          Cancel
                        </button>
                      ) : null}

                      {canAdminCancel ? (
                        <button
                          className="btn bookingsActionBtn bookingsActionCancel"
                          type="button"
                          onClick={() => onCancel(booking.id, true)}
                        >
                          Cancel
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {showRequestModal ? (
        <RequestBookingModal
          preselectedResourceId={preselectedResourceId}
          preselectedDate={calendarSelectedDate}
          onClose={() => {
            setShowRequestModal(false)
            setCalendarSelectedDate(null)
          }}
          onSuccess={() => {
            setShowRequestModal(false)
            setCalendarSelectedDate(null)
            loadBookings()
          }}
        />
      ) : null}

      {calendarDayModalDate ? (
        <div
          className="adminModalOverlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="calendar-day-bookings-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCalendarDayModalDate(null)
          }}
        >
          <div className="adminModal bookingsCalendarPopup">
            <section className="card adminModalCard">
              <div className="adminModalCardTop">
                <div>
                  <h2 id="calendar-day-bookings-title" style={{ margin: 0 }}>
                    Bookings on {formatBookingDate(calendarDayModalDate)}
                  </h2>
                  <p className="muted" style={{ margin: '6px 0 0 0' }}>
                    {bookingsOnCalendarDay.length} booking
                    {bookingsOnCalendarDay.length === 1 ? '' : 's'} on this day.
                  </p>
                </div>
                <button className="btn" type="button" onClick={() => setCalendarDayModalDate(null)}>
                  Close
                </button>
              </div>
              <ul className="bookingsCalendarPopupList">
                {bookingsOnCalendarDay.map((b) => (
                  <li key={b.id} className="bookingsDayListItem">
                    <div className="bookingsDayListMain">
                      <div className="bookingsDayListTitle">{b?.resourceName || 'Resource'}</div>
                      <div className="bookingsDayListMeta">
                        <span className="tableCellMono">{formatBookingTimeRange(b?.startTime, b?.endTime)}</span>
                        {isAdminView && b?.userName ? (
                          <span className="muted"> · {b.userName}</span>
                        ) : null}
                        <span className={statusClassName(b?.status)} style={{ marginLeft: 8 }}>
                          {b?.status || '-'}
                        </span>
                      </div>
                    </div>
                    <div className="bookingsDayListActions">
                      <button
                        className="btn btnGhost"
                        type="button"
                        style={{ fontSize: 12, padding: '6px 10px' }}
                        onClick={() => {
                          setCalendarDayModalDate(null)
                          setSelectedDetailsBooking(b)
                        }}
                      >
                        Full details
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="formActions" style={{ marginTop: 12, flexWrap: 'wrap' }}>
                <button
                  className="btn btnPrimary"
                  type="button"
                  onClick={() => {
                    setCalendarDayModalDate(null)
                    setShowRequestModal(true)
                  }}
                >
                  + Request booking for this date
                </button>
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {calendarEventModalBooking ? (
        <div
          className="adminModalOverlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="calendar-event-booking-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCalendarEventModalBooking(null)
          }}
        >
          <div className="adminModal bookingsCalendarPopup">
            <section className="card adminModalCard">
              <div className="adminModalCardTop">
                <h2 id="calendar-event-booking-title" style={{ margin: 0 }}>
                  Booking
                </h2>
                <button className="btn" type="button" onClick={() => setCalendarEventModalBooking(null)}>
                  Close
                </button>
              </div>
              <div className="formGrid" style={{ marginTop: 8 }}>
                <div className="tableCellStrong">{calendarEventModalBooking?.resourceName || '-'}</div>
                <div className="tableCell">{calendarEventModalBooking?.date || '-'}</div>
                <div className="tableCellMono">
                  {`${calendarEventModalBooking?.startTime || '-'} - ${calendarEventModalBooking?.endTime || '-'}`}
                </div>
                <div className="tableCell">{calendarEventModalBooking?.purpose || '-'}</div>
                {isAdminView ? (
                  <div className="tableCell">
                    <span className="label" style={{ display: 'block', marginBottom: 4 }}>
                      Requested By
                    </span>
                    {calendarEventModalBooking?.userName || '-'}
                  </div>
                ) : null}
                <div className="tableCell">
                  <span className={statusClassName(calendarEventModalBooking?.status)}>
                    {calendarEventModalBooking?.status || '-'}
                  </span>
                </div>
                {getBookingNote(calendarEventModalBooking) ? (
                  <div className="bookingsSelectedNote">
                    <span className="label">Note</span>
                    <p className="bookingsInlineNote">{getBookingNote(calendarEventModalBooking)}</p>
                  </div>
                ) : null}
              </div>
              <div className="formActions" style={{ marginTop: 12, flexWrap: 'wrap', gap: 8 }}>
                <button
                  className="btn btnPrimary"
                  type="button"
                  onClick={() => {
                    const b = calendarEventModalBooking
                    setCalendarEventModalBooking(null)
                    setSelectedDetailsBooking(b)
                  }}
                >
                  Full details
                </button>
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {viewNoteForBooking ? (
        <div
          className="adminModalOverlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-note-only-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setViewNoteForBooking(null)
          }}
        >
          <div className="adminModal bookingsViewNoteModal">
            <section className="card adminModalCard">
              <div className="adminModalCardTop">
                <h2 id="view-note-only-title" className="bookingsViewNoteModalTitle" style={{ margin: 0 }}>
                  Note
                </h2>
                <button className="btn" type="button" onClick={() => setViewNoteForBooking(null)}>
                  Close
                </button>
              </div>
              <p className="bookingsViewNoteModalBody">
                {getBookingNote(viewNoteForBooking) || '—'}
              </p>
            </section>
          </div>
        </div>
      ) : null}

      {selectedDetailsBooking ? (
        <div
          className="adminModalOverlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-details-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedDetailsBooking(null)
              setViewNoteForBooking(null)
            }
          }}
        >
          <div className="adminModal">
            <section className="card adminModalCard">
              <div className="adminModalCardTop">
                <div>
                  <h2 id="booking-details-title" style={{ margin: 0 }}>
                    Booking Details
                  </h2>
                  <p className="muted" style={{ margin: '6px 0 0 0' }}>
                    Full information for the selected booking.
                  </p>
                </div>
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    setSelectedDetailsBooking(null)
                    setViewNoteForBooking(null)
                  }}
                >
                  Close
                </button>
              </div>

              <div className="formGrid">
                <div className="field">
                  <span className="label">Resource</span>
                  <div className="tableCellStrong">{selectedDetailsBooking?.resourceName || '-'}</div>
                </div>
                <div className="field">
                  <span className="label">Requested By</span>
                  <div className="tableCell">{selectedDetailsBooking?.userName || '-'}</div>
                </div>
                <div className="field">
                  <span className="label">Date</span>
                  <div className="tableCell">{selectedDetailsBooking?.date || '-'}</div>
                </div>
                <div className="field">
                  <span className="label">Time</span>
                  <div className="tableCellMono">
                    {`${selectedDetailsBooking?.startTime || '-'} - ${selectedDetailsBooking?.endTime || '-'}`}
                  </div>
                </div>
                <div className="field">
                  <span className="label">Expected Attendees</span>
                  <div className="tableCellMono">{selectedDetailsBooking?.expectedAttendees ?? '-'}</div>
                </div>
                <div className="field">
                  <span className="label">Status</span>
                  <div>
                    <span className={statusClassName(selectedDetailsBooking?.status)}>
                      {selectedDetailsBooking?.status || '-'}
                    </span>
                  </div>
                </div>
                <div className="field">
                  <span className="label">Purpose</span>
                  <div className="tableCell">{selectedDetailsBooking?.purpose || '-'}</div>
                </div>
                {getBookingNote(selectedDetailsBooking) ? (
                  <div className="field">
                    <span className="label">Note</span>
                    <div className="tableCell">{getBookingNote(selectedDetailsBooking)}</div>
                  </div>
                ) : null}
              </div>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  )

  return bookingsContent
}
