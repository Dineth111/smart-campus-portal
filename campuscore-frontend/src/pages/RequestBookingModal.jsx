import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as resourceService from '../api/resourceService'
import * as bookingService from '../api/bookingService'

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10)
}

export default function RequestBookingModal({ onClose, onSuccess, preselectedResourceId, preselectedDate }) {
  const mountedRef = useRef(false)

  const [resources, setResources] = useState([])
  const [loadingResources, setLoadingResources] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const [form, setForm] = useState({
    resourceId: preselectedResourceId ?? '',
    date: preselectedDate || todayIsoDate(),
    startTime: '',
    endTime: '',
    purpose: '',
    expectedAttendees: 1,
  })

  useEffect(() => {
    setForm((current) => {
      if (!preselectedResourceId) return current
      return { ...current, resourceId: preselectedResourceId }
    })
  }, [preselectedResourceId])

  useEffect(() => {
    if (!preselectedDate) return
    setForm((current) => ({ ...current, date: preselectedDate }))
  }, [preselectedDate])

  const loadResources = useCallback(async () => {
    setLoadingResources(true)
    setError(null)

    try {
      const res = await resourceService.getAllResources({ page: 0, size: 200 })
      if (!mountedRef.current) return

      const items = Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.data?.content)
          ? res.data.content
          : []

      setResources(items)
      setForm((current) => {
        if (current.resourceId || !items[0]?.id) return current
        return { ...current, resourceId: items[0].id }
      })
    } catch (err) {
      if (!mountedRef.current) return
      const msg = err?.response?.data?.message || err?.message || 'Failed to load resources'
      setError(msg)
    } finally {
      if (mountedRef.current) setLoadingResources(false)
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    loadResources()
    return () => {
      mountedRef.current = false
    }
  }, [loadResources])

  const activeResources = useMemo(
    () => (resources ?? []).filter((item) => item?.status === 'ACTIVE'),
    [resources],
  )

  function validate() {
    const trimmedPurpose = form.purpose.trim()
    if (!form.resourceId) return 'Please select a resource'
    if (!form.date) return 'Please select a date'
    if (form.date < todayIsoDate()) return 'Date cannot be in the past'
    if (!form.startTime || !form.endTime) return 'Please provide start and end times'
    if (form.endTime <= form.startTime) return 'End time must be after start time'
    if (!trimmedPurpose) return 'Purpose is required'
    const count = Number(form.expectedAttendees)
    if (!Number.isFinite(count) || count < 1) return 'Expected attendees must be at least 1'
    return null
  }

  async function onSubmit(event) {
    event.preventDefault()
    setError(null)

    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        resourceId: form.resourceId,
        date: form.date,
        startTime: form.startTime,
        endTime: form.endTime,
        purpose: form.purpose.trim(),
        expectedAttendees: Number(form.expectedAttendees) || 1,
      }

      await bookingService.createBooking(payload)
      if (onSuccess) onSuccess()
    } catch (err) {
      const status = err?.response?.status
      if (status === 409) {
        setError(err?.response?.data?.message || 'Scheduling conflict: resource already booked for this time')
      } else {
        const msg = err?.response?.data?.message || err?.message || 'Failed to create booking'
        setError(msg)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="adminModalOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-request-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.()
      }}
    >
      <div className="adminModal">
        <section className="card adminModalCard">
          <div className="adminModalCardTop">
            <div>
              <h2 id="booking-request-title" style={{ margin: 0 }}>
                Request Booking
              </h2>
              <p className="muted" style={{ margin: '6px 0 0 0' }}>
                Submit a booking request for an active resource.
              </p>
            </div>
            <button className="btn" type="button" onClick={onClose} disabled={submitting}>
              Close
            </button>
          </div>

          {error ? <div className="error">{error}</div> : null}

          <form className="formGrid" onSubmit={onSubmit}>
            <div className="formRow2">
              <label className="field">
                <span className="label">Resource</span>
                <select
                  className="input"
                  value={form.resourceId}
                  onChange={(event) => setForm((current) => ({ ...current, resourceId: event.target.value }))}
                  disabled={loadingResources || submitting}
                >
                  <option value="">Select resource</option>
                  {activeResources.map((resource) => (
                    <option key={resource.id} value={resource.id}>
                      {resource.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span className="label">Date</span>
                <input
                  className="input"
                  type="date"
                  value={form.date}
                  min={todayIsoDate()}
                  onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))}
                  disabled={submitting}
                />
              </label>
            </div>

            <div className="formRow2">
              <label className="field">
                <span className="label">Start Time</span>
                <input
                  className="input"
                  type="time"
                  value={form.startTime}
                  onChange={(event) => setForm((current) => ({ ...current, startTime: event.target.value }))}
                  disabled={submitting}
                />
              </label>

              <label className="field">
                <span className="label">End Time</span>
                <input
                  className="input"
                  type="time"
                  value={form.endTime}
                  onChange={(event) => setForm((current) => ({ ...current, endTime: event.target.value }))}
                  disabled={submitting}
                />
              </label>
            </div>

            <label className="field">
              <span className="label">Purpose</span>
              <textarea
                className="input"
                rows={4}
                value={form.purpose}
                onChange={(event) => setForm((current) => ({ ...current, purpose: event.target.value }))}
                placeholder="Describe your booking purpose"
                disabled={submitting}
              />
            </label>

            <label className="field">
              <span className="label">Expected Attendees</span>
              <input
                className="input"
                type="number"
                min={1}
                value={form.expectedAttendees}
                onChange={(event) =>
                  setForm((current) => ({ ...current, expectedAttendees: event.target.value }))
                }
                disabled={submitting}
              />
            </label>

            <div className="formActions">
              <button className="btn btnPrimary" type="submit" disabled={submitting || loadingResources}>
                {submitting ? 'Submitting...' : 'Submit Request'}
              </button>
              <button className="btn" type="button" onClick={onClose} disabled={submitting}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  )
}
