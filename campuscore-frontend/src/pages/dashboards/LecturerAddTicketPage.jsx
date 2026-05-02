import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as ticketService from '../../api/ticketService'
import * as resourceService from '../../api/resourceService'

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
const MAX_IMAGES = 3

function extractResources(payload) {
  if (Array.isArray(payload?.content)) return payload.content
  if (Array.isArray(payload)) return payload
  return []
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function ImageThumb({ file, onRemove }) {
  const [url, setUrl] = useState(null)

  useEffect(() => {
    const u = URL.createObjectURL(file)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file])

  return (
    <div className="lecturerAddTicketThumb">
      {url ? <img src={url} alt="" /> : <span className="lecturerProSub" style={{ fontSize: 10, padding: 4 }}>…</span>}
      <button
        type="button"
        className="lecturerAddTicketThumbRemove"
        onClick={onRemove}
        aria-label={`Remove ${file.name}`}
        title="Remove"
      >
        ×
      </button>
    </div>
  )
}

/**
 * Log a maintenance ticket with up to 3 images (POST /api/tickets/form).
 */
export default function LecturerAddTicketPage() {
  const navigate = useNavigate()
  const fileInputId = useId()
  const fileInputRef = useRef(null)
  const [resources, setResources] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({
    resourceId: '',
    category: '',
    description: '',
    priority: 'MEDIUM',
  })
  const [files, setFiles] = useState([])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setError(null)
      try {
        const r = await resourceService.getAllResources({ page: 0, size: 200, sort: 'asc' })
        if (!cancelled) setResources(extractResources(r.data))
      } catch (e) {
        if (!cancelled) {
          setResources([])
          setError(e?.response?.data?.message || e?.message || 'Could not load resources')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const onPickedFiles = (e) => {
    const picked = Array.from(e.target.files || [])
    if (picked.length === 0) {
      e.target.value = ''
      return
    }
    setFiles((prev) => [...prev, ...picked].slice(0, MAX_IMAGES))
    e.target.value = ''
  }

  const removeAt = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    if (!form.resourceId || !form.category.trim() || !form.description.trim()) return
    setSubmitting(true)
    setError(null)
    try {
      const fd = new FormData()
      fd.append('resourceId', form.resourceId)
      fd.append('category', form.category.trim())
      fd.append('description', form.description.trim())
      fd.append('priority', form.priority)
      files.forEach((f) => fd.append('images', f))
      const { data: created } = await ticketService.createTicketForm(fd)
      const n = Array.isArray(created?.attachments) ? created.attachments.length : 0
      navigate('/lecturer/dashboard', {
        replace: true,
        state: { ticketCreated: true, photosUploaded: n },
      })
    } catch (err) {
      const data = err?.response?.data
      setError(
        (typeof data?.message === 'string' && data.message) || err?.message || 'Could not create ticket',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const slotsLeft = MAX_IMAGES - files.length
  const canAddMore = files.length < MAX_IMAGES

  return (
    <div className="lecturerProWrap lecturerAddTicketPage">
      <header className="lecturerProHero" style={{ marginBottom: '0.5rem' }}>
        <div className="lecturerProHeroContent">
          <div className="badge">Report an issue</div>
          <h1 className="lecturerProTitle">Add maintenance ticket</h1>
          <p className="lecturerProSub">
            Select a resource, describe the problem, and attach up to <strong>three</strong> photos to help
            facilities respond faster.
          </p>
        </div>
        <img
          className="lecturerProHeroImage"
          src="https://img.icons8.com/fluency/240/maintenance.png"
          alt=""
          width={220}
          height={220}
        />
      </header>

      <div className="lecturerAddTicketFormShell">
        <article className="lecturerAddTicketCard">
        {loading ? (
          <p className="lecturerProSub" style={{ margin: 0, padding: '0.5rem 0' }}>
            Loading resources…
          </p>
        ) : (
          <form onSubmit={onSubmit} className="lecturerAddTicketForm" noValidate>
            {error ? (
              <p className="techMaintError" role="alert">
                {error}
              </p>
            ) : null}

            <label htmlFor="ticket-resource">
              Resource <span className="lecturerAddTicketFormHint">required</span>
              <select
                id="ticket-resource"
                required
                value={form.resourceId}
                onChange={(e) => setForm((f) => ({ ...f, resourceId: e.target.value }))}
              >
                <option value="">Select a room or asset…</option>
                {resources.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} — {r.type}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor="ticket-category">
              Category <span className="lecturerAddTicketFormHint">e.g. HVAC, electrical, furniture</span>
              <input
                id="ticket-category"
                type="text"
                required
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                placeholder="Short label for the type of problem"
                autoComplete="off"
              />
            </label>

            <label htmlFor="ticket-desc">
              Description <span className="lecturerAddTicketFormHint">required — be specific</span>
              <textarea
                id="ticket-desc"
                required
                rows={5}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="What you observed, where it is, and any safety or access notes…"
              />
            </label>

            <label htmlFor="ticket-priority">
              Priority
              <select
                id="ticket-priority"
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>

            <div className="lecturerAddTicketUpload">
              <span id={`${fileInputId}-label`} style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--text-h)' }}>
                Photos <span className="lecturerAddTicketFormHint">optional · images only · max {MAX_IMAGES}</span>
              </span>

              <div className="lecturerAddTicketDrop" aria-describedby={`${fileInputId}-hint`}>
                <p>Add up to {MAX_IMAGES} images (PNG, JPG, WebP, etc.)</p>
                <input
                  ref={fileInputRef}
                  id={fileInputId}
                  className="lecturerAddTicketVisuallyHidden"
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={!canAddMore}
                  onChange={onPickedFiles}
                />
                <button
                  type="button"
                  className="btn btnGhost"
                  disabled={!canAddMore}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {files.length === 0 ? 'Choose images' : 'Add more images'}
                </button>
                <p className="lecturerAddTicketLimit" id={`${fileInputId}-hint`}>
                  {files.length} of {MAX_IMAGES} used
                  {slotsLeft > 0 ? ` · ${slotsLeft} remaining` : ' · maximum reached'}
                </p>
              </div>

              {files.length > 0 ? (
                <div className="lecturerAddTicketThumbs" aria-label="Selected images">
                  {files.map((f, i) => (
                    <div
                      key={`${f.name}-${f.lastModified}-${i}`}
                      style={{ display: 'grid', gap: 4, alignContent: 'start' }}
                    >
                      <ImageThumb file={f} onRemove={() => removeAt(i)} />
                      <span
                        className="lecturerAddTicketFormHint"
                        style={{ maxWidth: '4.5rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                        title={f.name}
                      >
                        {f.name}
                      </span>
                      <span className="lecturerAddTicketFormHint" style={{ fontSize: 10 }}>
                        {formatSize(f.size)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="lecturerProActions lecturerAddTicketFormActions">
              <button type="button" className="btn btnGhost" onClick={() => navigate(-1)} disabled={submitting}>
                Cancel
              </button>
              <button type="submit" className="btn btnPrimary" disabled={submitting || loading}>
                {submitting ? 'Submitting…' : 'Submit ticket'}
              </button>
            </div>
          </form>
        )}
        </article>
      </div>
    </div>
  )
}
