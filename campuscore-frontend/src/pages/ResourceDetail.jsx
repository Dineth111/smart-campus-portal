import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { normalizeRole, Roles } from '../auth/roles'
import * as resourceService from '../api/resourceService'
import RequestBookingModal from './RequestBookingModal'

export default function ResourceDetail() {
  const navigate = useNavigate()
  const location = useLocation()
  const { id } = useParams()

  const listPath = location?.pathname?.startsWith('/admin')
    ? '/admin/resources'
    : location?.pathname?.startsWith('/lecturer')
      ? '/lecturer/resources'
      : '/resources'

  const mountedRef = useRef(false)

  const { user } = useAuth()
  const isAdmin = useMemo(() => {
    const roles = (user?.roles ?? []).map(normalizeRole).filter(Boolean)
    return roles.includes(Roles.ADMIN)
  }, [user])
  const isManager = useMemo(() => {
    const roles = (user?.roles ?? []).map(normalizeRole).filter(Boolean)
    return roles.includes(Roles.MANAGER)
  }, [user])

  const bookingsPathAfterRequest = location?.pathname?.startsWith('/lecturer')
    ? '/lecturer/bookings'
    : location?.pathname?.startsWith('/admin')
      ? '/admin/bookings'
      : isManager
        ? '/manager/bookings'
        : '/bookings'

  const [resource, setResource] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [showBookingModal, setShowBookingModal] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)

  const load = useCallback(async () => {
    if (!id) {
      setResource(null)
      setError(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const res = await resourceService.getResourceById(id)
      if (!mountedRef.current) return
      setResource(res?.data ?? null)
    } catch (err) {
      if (!mountedRef.current) return
      const msg = err?.response?.data?.message || err?.message || 'Failed to load resource'
      setError(msg)
      setResource(null)
    } finally {
      if (mountedRef.current) setLoading(false)
    }
  }, [id])

  useEffect(() => {
    mountedRef.current = true
    load()
    return () => {
      mountedRef.current = false
    }
  }, [load])

  function closeDeleteConfirm() {
    if (deleting) return
    setDeleteConfirmOpen(false)
  }

  function openDeleteConfirm() {
    setError(null)
    setDeleteConfirmOpen(true)
  }

  async function confirmDeleteResource() {
    if (!id) return

    setDeleting(true)
    setError(null)

    try {
      await resourceService.deleteResource(id)
      navigate(listPath, { replace: true, state: { message: 'Resource deleted successfully.' } })
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to delete resource'
      setError(msg)
      setDeleteConfirmOpen(false)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="page">
      <header className="pageHeader">
        <h1 className="pageTitle">Resource Details</h1>
        <p className="pageSub">View resource information.</p>
      </header>

      <section className="card" style={{ marginBottom: 14 }}>
        <div className="formActions" style={{ flexWrap: 'wrap' }}>
          <button className="btn" type="button" onClick={() => navigate(listPath)}>
            Back to List
          </button>

          {resource?.status === 'ACTIVE' ? (
            <button
              className="btn btnPrimary"
              type="button"
              onClick={() => setShowBookingModal(true)}
              disabled={loading || !resource?.id}
            >
              Book This Resource
            </button>
          ) : null}

          {isAdmin ? (
            <>
              <button
                className="btn"
                type="button"
                onClick={() => navigate(`/admin/resources/${id}/edit`)}
                disabled={!id || loading}
              >
                Edit
              </button>
              <button
                className="btn"
                type="button"
                onClick={openDeleteConfirm}
                disabled={!id || deleting || loading}
              >
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </>
          ) : null}
        </div>
      </section>

      {loading ? (
        <section className="card">
          <div className="resourceState resourceStateLoading" role="status" aria-live="polite">
            <span className="resourceSpinner" aria-hidden="true" />
            <span className="resourceStateText muted">Loading resource...</span>
          </div>
        </section>
      ) : error ? (
        <section className="card">
          <div className="resourceState resourceStateError error" role="alert">
            <div>{error}</div>
            <div className="formActions" style={{ marginTop: 10 }}>
              <button className="btn" type="button" onClick={load}>
                Retry
              </button>
            </div>
          </div>
        </section>
      ) : !resource ? (
        <section className="card">
          <div className="resourceState resourceStateEmpty muted">Resource not found.</div>
        </section>
      ) : (
        <section className="card">
          <div className="formGrid">
            <label className="field">
              <span className="label">ID</span>
              <div className="tableCellMono">{resource.id ?? '—'}</div>
            </label>

            <label className="field">
              <span className="label">Name</span>
              <div className="tableCellStrong">{resource.name ?? '—'}</div>
            </label>

            <label className="field">
              <span className="label">Type</span>
              <div className="tableCell">{resource.type ?? '—'}</div>
            </label>

            <label className="field">
              <span className="label">Capacity</span>
              <div className="tableCellMono">
                {Number.isFinite(resource.capacity) ? resource.capacity : resource.capacity ?? '—'}
              </div>
            </label>

            <label className="field">
              <span className="label">Location</span>
              <div className="tableCell">{resource.location ?? '—'}</div>
            </label>

            <label className="field">
              <span className="label">Availability Windows</span>
              <div className="tableCell">{resource.availabilityWindows ?? '—'}</div>
            </label>

            <label className="field">
              <span className="label">Status</span>
              <div className="tableCell">{resource.status ?? '—'}</div>
            </label>
          </div>
        </section>
      )}

      {deleteConfirmOpen ? (
        <div
          className="adminModalOverlay adminDeleteUserOverlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-resource-dialog-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeDeleteConfirm()
          }}
        >
          <div className="adminModal adminModalConfirm adminDeleteUserModal">
            <section className="card adminModalCard adminDeleteUserModalCard">
              <h2 className="adminDeleteUserTitle" id="delete-resource-dialog-title">
                Delete resource?
              </h2>
              <p className="confirmDialogText">
                Delete resource{' '}
                <strong>&quot;{resource?.name || resource?.id || id}&quot;</strong>? This cannot be undone.
              </p>
              <div className="confirmDialogActions">
                <button
                  type="button"
                  className="btn btnGhost adminDeleteUserCancelBtn"
                  onClick={closeDeleteConfirm}
                  disabled={deleting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btnDanger adminDeleteUserConfirmBtn"
                  onClick={() => void confirmDeleteResource()}
                  disabled={deleting}
                >
                  {deleting ? 'Deleting…' : 'Delete resource'}
                </button>
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {showBookingModal ? (
        <RequestBookingModal
          preselectedResourceId={resource?.id}
          onClose={() => setShowBookingModal(false)}
          onSuccess={() => {
            setShowBookingModal(false)
            navigate(bookingsPathAfterRequest, {
              state: { message: 'Booking request submitted successfully.' },
            })
          }}
        />
      ) : null}
    </div>
  )
}
