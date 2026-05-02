import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { Eye, Pencil, Trash2 } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { normalizeRole, Roles } from '../auth/roles'
import * as resourceService from '../api/resourceService'
import ResourceForm from '../components/ResourceForm.jsx'

function extractItemsAndTotalPages(payload) {
  if (Array.isArray(payload)) {
    return { items: payload, totalPages: 1 }
  }

  const items = Array.isArray(payload?.content)
    ? payload.content
    : Array.isArray(payload?.items)
      ? payload.items
      : Array.isArray(payload?.data)
        ? payload.data
        : []

  const totalPages =
    typeof payload?.totalPages === 'number'
      ? payload.totalPages
      : typeof payload?.page?.totalPages === 'number'
        ? payload.page.totalPages
        : 1

  return { items, totalPages: Math.max(1, totalPages) }
}

export default function ResourceList() {
  const navigate = useNavigate()
  const location = useLocation()

  const { user } = useAuth()

  const normalizedRoles = useMemo(
    () => (user?.roles ?? []).map(normalizeRole).filter(Boolean),
    [user],
  )
  const isAdmin = useMemo(() => normalizedRoles.includes(Roles.ADMIN), [normalizedRoles])
  const isAdminResourcesRoute = isAdmin && location?.pathname?.startsWith('/admin/resources')

  const successMessage = location?.state?.message

  const mountedRef = useRef(false)
  const lastParamsRef = useRef(undefined)

  const [filters, setFilters] = useState({
    type: '',
    minCapacity: '',
    location: '',
  })

  const [appliedFilters, setAppliedFilters] = useState({})

  const [currentPage, setCurrentPage] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const pageSize = 10

  const [resources, setResources] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [showCreateModal, setShowCreateModal] = useState(false)
  const [createError, setCreateError] = useState(null)
  const [creating, setCreating] = useState(false)
  const [createSuccessModal, setCreateSuccessModal] = useState(false)

  const [exportingPdf, setExportingPdf] = useState(false)
  const [exportPdfError, setExportPdfError] = useState(null)

  const [showEditModal, setShowEditModal] = useState(false)
  const [editId, setEditId] = useState(null)
  const [editInitialData, setEditInitialData] = useState(null)
  const [editLoading, setEditLoading] = useState(false)
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState(null)

  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(null)

  function extractCreateErrorMessage(err) {
    const payload = err?.response?.data

    if (typeof payload === 'string' && payload.trim()) return payload

    const message = payload?.message || err?.message
    if (message) return message

    if (payload?.errors && typeof payload.errors === 'object') {
      const parts = Object.values(payload.errors).filter(Boolean).map(String)
      if (parts.length) return parts.join(' ')
    }

    return 'Failed to create resource'
  }

  const buildParams = useCallback(() => {
    const params = {}

    if (filters.type.trim()) params.type = filters.type.trim()
    if (filters.location.trim()) params.location = filters.location.trim()

    const cap = Number(filters.minCapacity)
    if (filters.minCapacity !== '' && Number.isFinite(cap)) params.minCapacity = cap

    return params
  }, [filters])

  const loadResources = useCallback(async (params) => {
    lastParamsRef.current = params

    setLoading(true)
    setError(null)

    try {
      const res = await resourceService.getAllResources(params)
      if (!mountedRef.current) return

      const { items, totalPages: pages } = extractItemsAndTotalPages(res?.data)
      setResources(items)
      setTotalPages(pages)
    } catch (err) {
      if (!mountedRef.current) return
      const msg = err?.response?.data?.message || err?.message || 'Failed to load resources'
      setError(msg)
    } finally {
      if (mountedRef.current) setLoading(false)
    }
  }, [])

  const closeEditModal = useCallback(() => {
    if (editSaving) return
    setShowEditModal(false)
    setEditId(null)
    setEditInitialData(null)
    setEditLoading(false)
    setEditSaving(false)
    setEditError(null)
  }, [editSaving])

  const openEditModal = useCallback(
    async (id) => {
      if (!id) return

      setShowEditModal(true)
      setEditId(String(id))
      setEditInitialData(null)
      setEditError(null)
      setEditLoading(true)

      try {
        const res = await resourceService.getResourceById(id)
        if (!mountedRef.current) return
        setEditInitialData(res?.data ?? null)
      } catch (err) {
        if (!mountedRef.current) return
        const msg = err?.response?.data?.message || err?.message || 'Failed to load resource'
        setEditError(msg)
        setEditInitialData(null)
      } finally {
        if (mountedRef.current) setEditLoading(false)
      }
    },
    [setShowEditModal],
  )

  async function handleEditResource(data) {
    if (!editId) return

    setEditError(null)
    setEditSaving(true)

    try {
      await resourceService.updateResource(editId, data)
      closeEditModal()
      await loadResources(lastParamsRef.current)
    } catch (err) {
      const payload = err?.response?.data
      const msg = (typeof payload === 'string' && payload.trim()) || payload?.message || err?.message || 'Failed to update resource'
      setEditError(msg)
      setEditSaving(false)
    }
  }

  const requestDelete = useCallback((target) => {
    if (!target?.id) return
    setDeleteTarget({ id: target.id, name: target.name })
    setDeleteError(null)
    setShowDeleteModal(true)
  }, [])

  const closeDeleteModal = useCallback(() => {
    if (deleting) return
    setShowDeleteModal(false)
    setDeleteTarget(null)
    setDeleteError(null)
    setDeleting(false)
  }, [deleting])

  async function confirmDelete() {
    if (!deleteTarget?.id) return

    setDeleteError(null)
    setDeleting(true)

    try {
      await resourceService.deleteResource(deleteTarget.id)
      closeDeleteModal()
      await loadResources(lastParamsRef.current)
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to delete resource'
      setDeleteError(msg)
      setDeleting(false)
    }
  }

  const exportResourcesPdf = useCallback(async () => {
    if (exportingPdf) return

    setExportingPdf(true)

    setExportPdfError(null)
    try {
      const pageSizeForExport = 500
      const paramsBase = { ...appliedFilters, page: 0, size: pageSizeForExport }

      const first = await resourceService.getAllResources(paramsBase)
      const firstExtract = extractItemsAndTotalPages(first?.data)

      let items = firstExtract.items
      const pages = firstExtract.totalPages

      if (pages > 1) {
        for (let page = 1; page < pages; page += 1) {
          const res = await resourceService.getAllResources({ ...appliedFilters, page, size: pageSizeForExport })
          const { items: nextItems } = extractItemsAndTotalPages(res?.data)
          items = items.concat(nextItems)
        }
      }

      const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
      const now = new Date()

      doc.setFontSize(16)
      doc.text('Resources Report', 40, 40)

      doc.setFontSize(10)
      doc.text(`Generated: ${now.toLocaleString()}`, 40, 58)
      doc.text(`Total resources: ${items.length}`, 40, 72)

      const body = (items ?? []).map((r) => [
        r?.name ?? '—',
        r?.type ?? '—',
        Number.isFinite(r?.capacity) ? String(r.capacity) : '—',
        r?.location ?? '—',
        r?.status ?? '—',
      ])

      autoTable(doc, {
        startY: 90,
        head: [['Name', 'Type', 'Capacity', 'Location', 'Status']],
        body,
        styles: { fontSize: 9, cellPadding: 4 },
        headStyles: { fillColor: [13, 92, 92] },
        margin: { left: 40, right: 40 },
      })

      doc.save('resources.pdf')
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to export PDF'
      setExportPdfError(msg)
    } finally {
      setExportingPdf(false)
    }
  }, [appliedFilters, exportingPdf])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [loadResources])

  useEffect(() => {
    if (!isAdminResourcesRoute) return

    const state = location?.state ?? {}

    if (state?.openCreateModal) {
      setShowCreateModal(true)
      navigate(location.pathname, { replace: true, state: { message: state?.message } })
      return
    }

    if (state?.openEditModalId) {
      openEditModal(state.openEditModalId)
      navigate(location.pathname, { replace: true, state: { message: state?.message } })
    }
  }, [isAdminResourcesRoute, location, navigate, openEditModal])

  useEffect(() => {
    if (!mountedRef.current) return
    loadResources({ ...appliedFilters, page: currentPage, size: pageSize })
  }, [appliedFilters, currentPage, loadResources])

  async function handleCreateResource(data) {
    setCreateError(null)
    setCreating(true)

    try {
      await resourceService.createResource(data)
      setShowCreateModal(false)
      setCreateSuccessModal(true)

      const params =
        lastParamsRef.current ?? {
          ...appliedFilters,
          page: currentPage,
          size: pageSize,
        }

      await loadResources(params)
    } catch (err) {
      setCreateError(extractCreateErrorMessage(err))
    } finally {
      setCreating(false)
    }
  }

  const rows = useMemo(() => {
    return (resources ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      type: r.type,
      capacity: r.capacity,
      location: r.location,
      status: r.status,
    }))
  }, [resources])

  const gridStyle = {
    gridTemplateColumns: isAdmin ? '1.4fr 1fr 0.7fr 1.2fr 1fr 1.6fr' : '1.4fr 1fr 0.7fr 1.2fr 1fr 0.9fr',
  }

  function onReset() {
    setFilters({ type: '', minCapacity: '', location: '' })
    setAppliedFilters({})
    setCurrentPage(0)
  }

  const pageContent = (
    <div className="page">
      <header className="pageHeader">
        <div className="pageHeaderRow">
          <div className="pageHeaderTitleGroup">
            <h1 className="pageTitle">Resources</h1>
            <p className="pageSub">Browse available resources.</p>
          </div>

          {isAdminResourcesRoute ? (
            <div className="pageHeaderActions">
              <button
                className="btn"
                type="button"
                onClick={exportResourcesPdf}
                disabled={exportingPdf || loading}
                title="Download the full resources list as a PDF"
              >
                {exportingPdf ? 'Generating PDF…' : 'Export PDF'}
              </button>
              <button className="btn btnPrimary" type="button" onClick={() => setShowCreateModal(true)}>
                + Add resource
              </button>
            </div>
          ) : null}
        </div>
      </header>

      {successMessage ? <div className="success">{successMessage}</div> : null}
      {exportPdfError ? (
        <div className="error" role="alert">
          <div>{exportPdfError}</div>
          <div className="formActions" style={{ marginTop: 8 }}>
            <button type="button" className="btn btnGhost" onClick={() => setExportPdfError(null)}>
              Dismiss
            </button>
          </div>
        </div>
      ) : null}

      <section className="card" style={{ marginBottom: 14 }}>
        <form
          className="formGrid"
          onSubmit={(e) => {
            e.preventDefault()
            const params = buildParams()
            setAppliedFilters(params)
            setCurrentPage(0)
          }}
        >
          <div className="resourcesFilterGrid">
            <label className="field">
              <span className="label">Type</span>
              <input
                className="input"
                value={filters.type}
                onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value }))}
                placeholder="e.g., LAB"
              />
            </label>

            <label className="field">
              <span className="label">Min Capacity</span>
              <input
                className="input"
                type="number"
                min={0}
                value={filters.minCapacity}
                onChange={(e) => setFilters((f) => ({ ...f, minCapacity: e.target.value }))}
                placeholder="e.g., 30"
              />
            </label>

            <label className="field">
              <span className="label">Location</span>
              <input
                className="input"
                value={filters.location}
                onChange={(e) => setFilters((f) => ({ ...f, location: e.target.value }))}
                placeholder="e.g., Block A"
              />
            </label>
          </div>

          <div className="resourcesFilterActions">
            <button className="btn btnPrimary" type="submit" disabled={loading}>
              Search
            </button>
            <button className="btn" type="button" onClick={onReset} disabled={loading}>
              Reset
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        {loading ? (
          <div className="resourceState resourceStateLoading" role="status" aria-live="polite">
            <span className="resourceSpinner" aria-hidden="true" />
            <span className="resourceStateText muted">Loading resources...</span>
          </div>
        ) : error ? (
          <div className="resourceState resourceStateError error" role="alert">
            <div>{error}</div>
            <div className="formActions" style={{ marginTop: 10 }}>
              <button className="btn" type="button" onClick={() => loadResources(lastParamsRef.current)}>
                Retry
              </button>
            </div>
          </div>
        ) : rows.length === 0 ? (
          <div className="resourceState resourceStateEmpty muted">No resources found.</div>
        ) : (
          <div>
            <div className="table">
              <div className="tableHead" style={gridStyle}>
                <div>Name</div>
                <div>Type</div>
                <div>Capacity</div>
                <div>Location</div>
                <div>Status</div>
                <div />
              </div>

              {rows.map((r) => (
                <div className="tableRow" style={gridStyle} key={r.id}>
                  <div className="tableCellStrong">{r.name || '—'}</div>
                  <div className="tableCell">{r.type || '—'}</div>
                  <div className="tableCellMono">{Number.isFinite(r.capacity) ? r.capacity : '—'}</div>
                  <div className="tableCell">{r.location || '—'}</div>
                  <div className="tableCell">{r.status || '—'}</div>
                  <div className="tableRowActions">
                    <button
                      type="button"
                      className="btn btnGhost"
                      onClick={() => {
                        if (!r.id) return
                        navigate(`${r.id}`)
                      }}
                      disabled={!r.id}
                      title="View details"
                      aria-label={`View details ${r.name || ''}`.trim()}
                    >
                      <Eye size={18} strokeWidth={1.75} aria-hidden />
                    </button>

                    {isAdmin && location?.pathname?.startsWith('/admin') ? (
                      <>
                        <button
                          type="button"
                          className="btn btnGhost"
                          onClick={() => {
                            if (!r.id) return
                            openEditModal(r.id)
                          }}
                          disabled={!r.id}
                          title="Edit resource"
                          aria-label={`Edit ${r.name || ''}`.trim()}
                        >
                          <Pencil size={18} strokeWidth={1.75} aria-hidden />
                        </button>
                        <button
                          type="button"
                          className="btn btnGhost"
                          onClick={() => requestDelete({ id: r.id, name: r.name })}
                          disabled={!r.id}
                          title="Delete resource"
                          aria-label={`Delete ${r.name || ''}`.trim()}
                          style={{ color: '#991b1b' }}
                        >
                          <Trash2 size={18} strokeWidth={1.75} aria-hidden />
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            {totalPages > 1 ? (
              <div className="formActions" style={{ marginTop: 12, flexWrap: 'wrap' }}>
                <button
                  className="btn"
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                  disabled={currentPage <= 0}
                >
                  Previous
                </button>

                {Array.from({ length: totalPages }, (_, i) => i).map((p) => (
                  <button
                    key={p}
                    className={p === currentPage ? 'btn btnPrimary' : 'btn'}
                    type="button"
                    onClick={() => setCurrentPage(p)}
                    disabled={p === currentPage}
                  >
                    {p + 1}
                  </button>
                ))}

                <button
                  className="btn"
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={currentPage >= totalPages - 1}
                >
                  Next
                </button>
              </div>
            ) : null}
          </div>
        )}
      </section>

      {showCreateModal ? (
        <div
          className="adminModalOverlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-add-resource-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !creating) setShowCreateModal(false)
          }}
        >
          <div className="adminModal">
            <section className="card adminModalCard">
              <div className="adminModalCardTop">
                <div>
                  <h2 id="admin-add-resource-title" style={{ margin: 0 }}>
                    Add resource
                  </h2>
                  <p className="muted" style={{ margin: '6px 0 0 0' }}>
                    Create a new resource.
                  </p>
                </div>
                <button className="btn" type="button" onClick={() => setShowCreateModal(false)} disabled={creating}>
                  Close
                </button>
              </div>

              {createError ? <div className="error">{createError}</div> : null}

              <div style={{ opacity: creating ? 0.7 : 1, pointerEvents: creating ? 'none' : 'auto' }}>
                <ResourceForm
                  initialData={null}
                  isEdit={false}
                  onSubmit={handleCreateResource}
                  onCancel={() => {
                    if (!creating) setShowCreateModal(false)
                  }}
                />
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {showEditModal ? (
        <div
          className="adminModalOverlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-edit-resource-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !editSaving) closeEditModal()
          }}
        >
          <div className="adminModal">
            <section className="card adminModalCard">
              <div className="adminModalCardTop">
                <div>
                  <h2 id="admin-edit-resource-title" style={{ margin: 0 }}>
                    Edit resource
                  </h2>
                  <p className="muted" style={{ margin: '6px 0 0 0' }}>
                    Update resource details.
                  </p>
                </div>
                <button className="btn" type="button" onClick={closeEditModal} disabled={editSaving}>
                  Close
                </button>
              </div>

              {editError ? <div className="error">{editError}</div> : null}

              {editLoading ? (
                <div className="resourceState resourceStateLoading" role="status" aria-live="polite">
                  <span className="resourceSpinner" aria-hidden="true" />
                  <span className="resourceStateText muted">Loading resource...</span>
                </div>
              ) : !editId || !editInitialData ? (
                <div className="resourceState resourceStateEmpty muted">Resource not found.</div>
              ) : (
                <div style={{ opacity: editSaving ? 0.7 : 1, pointerEvents: editSaving ? 'none' : 'auto' }}>
                  <ResourceForm
                    key={editId}
                    initialData={editInitialData}
                    isEdit={true}
                    onSubmit={handleEditResource}
                    onCancel={closeEditModal}
                  />
                </div>
              )}
            </section>
          </div>
        </div>
      ) : null}

      {showDeleteModal ? (
        <div
          className="adminModalOverlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-delete-resource-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deleting) closeDeleteModal()
          }}
        >
          <div className="adminModal adminModalConfirm">
            <section className="card adminModalCard" style={{ padding: '1.1rem 1.15rem' }}>
              <h2 className="pageTitle" id="admin-delete-resource-title" style={{ fontSize: '1.15rem' }}>
                Delete resource?
              </h2>
              <p className="confirmDialogText">
                Delete resource <strong>&quot;{deleteTarget?.name || 'this resource'}&quot;</strong>? This cannot be undone.
              </p>
              {deleteError ? <div className="error">{deleteError}</div> : null}
              <div className="confirmDialogActions">
                <button type="button" className="btn btnGhost" onClick={closeDeleteModal} disabled={deleting}>
                  Cancel
                </button>
                <button type="button" className="btn btnDanger" onClick={confirmDelete} disabled={deleting}>
                  {deleting ? 'Deleting…' : 'Delete resource'}
                </button>
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {createSuccessModal ? (
        <div
          className="adminModalOverlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="resource-created-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCreateSuccessModal(false)
          }}
        >
          <div className="adminModal adminModalConfirm">
            <section className="card adminModalCard" style={{ padding: '1.1rem 1.15rem' }}>
              <h2 className="pageTitle" id="resource-created-title" style={{ fontSize: '1.15rem' }}>
                Resource created
              </h2>
              <p className="confirmDialogText">The resource was added successfully.</p>
              <div className="confirmDialogActions">
                <button type="button" className="btn btnPrimary" onClick={() => setCreateSuccessModal(false)}>
                  OK
                </button>
              </div>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  )

  return pageContent
}
