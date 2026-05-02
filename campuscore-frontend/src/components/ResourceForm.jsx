import { useState } from 'react'

const RESOURCE_TYPES = ['Lecture Hall', 'Lab', 'Meeting Room', 'Projector', 'Other']
const RESOURCE_STATUSES = ['ACTIVE', 'OUT_OF_SERVICE']

function normalizeTimeValue(value) {
  const str = String(value || '').trim()
  const match = str.match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return ''

  const hours = String(match[1]).padStart(2, '0')
  const minutes = match[2]
  return `${hours}:${minutes}`
}

function parseAvailabilityWindowTimes(availabilityWindows) {
  const text = String(availabilityWindows || '')
  const match = text.match(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/)
  if (!match) return { startTime: '', endTime: '' }

  return {
    startTime: normalizeTimeValue(match[1]),
    endTime: normalizeTimeValue(match[2]),
  }
}

function normalizeInitialData(initialData) {
  const data = initialData ?? {}
  const parsedTimes = parseAvailabilityWindowTimes(data.availabilityWindows)

  return {
    name: data.name ?? '',
    type: data.type ?? '',
    capacity: Number.isFinite(data.capacity) ? String(data.capacity) : data.capacity != null ? String(data.capacity) : '',
    location: data.location ?? '',
    availabilityWindows: data.availabilityWindows ?? '',
    availabilityStartTime: parsedTimes.startTime,
    availabilityEndTime: parsedTimes.endTime,
    status: data.status ?? 'ACTIVE',
  }
}

function validate(form) {
  const errors = {}

  if (!String(form.name).trim()) errors.name = 'Name is required.'
  if (!String(form.type).trim()) errors.type = 'Type is required.'

  const cap = Number(form.capacity)
  if (!Number.isFinite(cap) || cap < 1) errors.capacity = 'Capacity must be at least 1.'

  return errors
}

export default function ResourceForm({ initialData, onSubmit, isEdit, onCancel }) {
  const initialState = normalizeInitialData(initialData)

  const [form, setForm] = useState(initialState)
  const [errors, setErrors] = useState({})

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function updateAvailabilityTime(field, value) {
    setForm((prev) => {
      const next = { ...prev, [field]: value }

      const nextStart = field === 'availabilityStartTime' ? value : prev.availabilityStartTime
      const nextEnd = field === 'availabilityEndTime' ? value : prev.availabilityEndTime
      const nextComputed = nextStart && nextEnd ? `${nextStart} - ${nextEnd}` : ''

      const prevComputed = prev.availabilityStartTime && prev.availabilityEndTime ? `${prev.availabilityStartTime} - ${prev.availabilityEndTime}` : ''
      const prevWasComputed = prevComputed && String(prev.availabilityWindows || '').trim() === prevComputed

      if (nextComputed) {
        next.availabilityWindows = nextComputed
      } else if (prevWasComputed) {
        next.availabilityWindows = ''
      }

      return next
    })
  }

  function handleSubmit(e) {
    e.preventDefault()

    const nextErrors = validate(form)
    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) return

    onSubmit?.({
      name: String(form.name).trim(),
      type: form.type,
      capacity: Number(form.capacity),
      location: String(form.location).trim() || null,
      availabilityWindows: String(form.availabilityWindows).trim() || null,
      status: form.status,
    })
  }

  function handleCancel() {
    setForm(initialState)
    setErrors({})
    onCancel?.()
  }

  return (
    <form className="formGrid" onSubmit={handleSubmit}>
      <label className="field">
        <span className="label">Name</span>
        <input className="input" value={form.name} onChange={(e) => updateField('name', e.target.value)} required />
        {errors.name ? <div className="error">{errors.name}</div> : null}
      </label>

      <label className="field">
        <span className="label">Type</span>
        <select className="input" value={form.type} onChange={(e) => updateField('type', e.target.value)} required>
          <option value="" disabled>
            Select a type
          </option>
          {RESOURCE_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        {errors.type ? <div className="error">{errors.type}</div> : null}
      </label>

      <label className="field">
        <span className="label">Capacity</span>
        <input
          className="input"
          type="number"
          min={1}
          value={form.capacity}
          onChange={(e) => updateField('capacity', e.target.value)}
          required
        />
        {errors.capacity ? <div className="error">{errors.capacity}</div> : null}
      </label>

      <label className="field">
        <span className="label">Location</span>
        <input
          className="input"
          value={form.location}
          onChange={(e) => updateField('location', e.target.value)}
          placeholder="Optional"
        />
      </label>

      <label className="field">
        <span className="label">Availability Window</span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            className="input"
            type="time"
            value={form.availabilityStartTime}
            onChange={(e) => updateAvailabilityTime('availabilityStartTime', normalizeTimeValue(e.target.value))}
            style={{ flex: 1 }}
          />
          <span className="muted">-</span>
          <input
            className="input"
            type="time"
            value={form.availabilityEndTime}
            onChange={(e) => updateAvailabilityTime('availabilityEndTime', normalizeTimeValue(e.target.value))}
            style={{ flex: 1 }}
          />
        </div>
        <textarea
          className="input"
          rows={3}
          value={form.availabilityWindows}
          onChange={(e) => updateField('availabilityWindows', e.target.value)}
          onBlur={(e) => {
            const parsed = parseAvailabilityWindowTimes(e.target.value)
            if (!parsed.startTime || !parsed.endTime) return
            setForm((prev) => ({
              ...prev,
              availabilityStartTime: parsed.startTime,
              availabilityEndTime: parsed.endTime,
            }))
          }}
          placeholder="Optional"
        />
      </label>

      <label className="field">
        <span className="label">Status</span>
        <select className="input" value={form.status} onChange={(e) => updateField('status', e.target.value)}>
          {RESOURCE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>

      <div className="formActions">
        <button className="btn btnPrimary" type="submit">
          {isEdit ? 'Update' : 'Save'}
        </button>
        <button className="btn btnGhost" type="button" onClick={handleCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
