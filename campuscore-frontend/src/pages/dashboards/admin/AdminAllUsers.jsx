import { useCallback, useEffect, useMemo, useState } from 'react'
import { FileDown, Pencil, PlusCircle, Trash2 } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { http } from '../../../api/http'
import { normalizeRole, Roles } from '../../../auth/roles'
import { useAuth } from '../../../auth/AuthContext'

const EDIT_ROLE_OPTIONS = [
  Roles.ADMIN,
  Roles.MANAGER,
  Roles.LECTURER,
  Roles.TECHNICIAN,
  Roles.STUDENT,
]

function formatRoles(roles) {
  const list = roles ?? []
  if (!Array.isArray(list) || list.length === 0) return '—'
  return list.map(normalizeRole).filter(Boolean).join(', ')
}

function exportUsersPdf({ rows, nameQuery, emailQuery, roleQuery }) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const margin = 40
  let cursorY = 44

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.text('CampusCore Users Report', margin, cursorY)

  cursorY += 18
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(90, 90, 90)
  doc.text(
    `Generated ${new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date())}`,
    margin,
    cursorY,
  )

  const filters = [
    `Name: ${String(nameQuery || '').trim() || 'All'}`,
    `Email: ${String(emailQuery || '').trim() || 'All'}`,
    `Role: ${String(roleQuery || '').trim() || 'All'}`,
  ].join(' | ')
  doc.text(filters, margin, cursorY + 14)
  doc.setTextColor(0, 0, 0)

  autoTable(doc, {
    startY: cursorY + 28,
    margin: { left: margin, right: margin },
    head: [['Name', 'Email', 'Roles']],
    body: rows.length
      ? rows.map((u) => [u?.name || '-', u?.email || '-', formatRoles(u?.roles) || '—'])
      : [['-', '-', '-']],
    styles: {
      fontSize: 10,
      cellPadding: 6,
      overflow: 'linebreak',
      valign: 'middle',
    },
    headStyles: {
      fillColor: [13, 92, 92],
      textColor: 255,
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 160 },
      1: { cellWidth: 220 },
      2: { cellWidth: 'auto' },
    },
  })

  doc.save(`campuscore-users-${new Date().toISOString().slice(0, 10)}.pdf`)
}

export default function AdminAllUsers() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user: authUser } = useAuth()

  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [nameQuery, setNameQuery] = useState('')
  const [emailQuery, setEmailQuery] = useState('')
  const [roleQuery, setRoleQuery] = useState('')

  const [editOpen, setEditOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editRoles, setEditRoles] = useState(() => new Set())
  const [editPassword, setEditPassword] = useState('')
  const [actionError, setActionError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [deleteModal, setDeleteModal] = useState(null)

  const loadUsers = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await http.get('/api/admin/users')
      setUsers(res.data ?? [])
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to load users'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let mounted = true
    ;(async () => {
      if (!mounted) return
      await loadUsers()
    })()
    return () => {
      mounted = false
    }
  }, [loadUsers])

  const rows = useMemo(() => {
    return (users ?? []).map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      roles: (u.roles ?? []).map(normalizeRole).filter(Boolean),
    }))
  }, [users])

  const roleOptions = useMemo(() => {
    const base = [Roles.ADMIN, Roles.MANAGER, Roles.LECTURER, Roles.TECHNICIAN, Roles.STUDENT]
    const observed = new Set()
    for (const r of rows) {
      for (const role of r?.roles ?? []) {
        const normalized = normalizeRole(role)
        if (normalized) observed.add(normalized)
      }
    }
    const extras = Array.from(observed)
      .filter((r) => !base.includes(r))
      .sort((a, b) => a.localeCompare(b))
    return [...base, ...extras]
  }, [rows])

  const filteredRows = useMemo(() => {
    const nameQ = String(nameQuery || '').trim().toLowerCase()
    const emailQ = String(emailQuery || '').trim().toLowerCase()
    const roleQ = String(roleQuery || '').trim().toUpperCase()

    return (rows ?? []).filter((r) => {
      if (nameQ && !String(r?.name || '').toLowerCase().includes(nameQ)) return false
      if (emailQ && !String(r?.email || '').toLowerCase().includes(emailQ)) return false
      if (roleQ) {
        const roles = (r?.roles ?? []).map(normalizeRole).filter(Boolean)
        if (!roles.includes(roleQ)) return false
      }
      return true
    })
  }, [rows, nameQuery, emailQuery, roleQuery])

  function handleExportPdf() {
    if (loading) return
    exportUsersPdf({ rows: filteredRows, nameQuery, emailQuery, roleQuery })
  }

  function openEdit(row) {
    setActionError(null)
    setEditingId(row.id)
    setEditName(String(row.name ?? ''))
    setEditEmail(String(row.email ?? ''))
    setEditRoles(new Set((row.roles ?? []).map(normalizeRole).filter(Boolean)))
    setEditPassword('')
    setEditOpen(true)
  }

  function closeEdit() {
    setEditOpen(false)
    setEditingId(null)
    setActionError(null)
    setEditPassword('')
    setSaving(false)
  }

  function toggleEditRole(role) {
    setEditRoles((prev) => {
      const next = new Set(prev)
      if (next.has(role)) next.delete(role)
      else next.add(role)
      return next
    })
  }

  async function submitEdit(event) {
    event.preventDefault()
    if (!editingId) return
    setActionError(null)
    if (!editName.trim() || !editEmail.trim()) {
      setActionError('Name and email are required.')
      return
    }
    if (editRoles.size === 0) {
      setActionError('Select at least one role.')
      return
    }
    setSaving(true)
    try {
      const body = {
        name: editName.trim(),
        email: editEmail.trim(),
        roles: Array.from(editRoles),
      }
      if (editPassword.trim()) {
        body.password = editPassword.trim()
      }
      await http.put(`/api/admin/users/${editingId}`, body)
      await loadUsers()
      closeEdit()
      navigate(location.pathname, {
        replace: true,
        state: { userUpdated: true, userUpdatedMessage: 'User updated successfully.' },
      })
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to update user'
      setActionError(msg)
    } finally {
      setSaving(false)
    }
  }

  const editRoleCheckboxList = useMemo(() => {
    const s = new Set(EDIT_ROLE_OPTIONS)
    for (const r of editRoles) s.add(r)
    return Array.from(s).sort((a, b) => a.localeCompare(b))
  }, [editRoles])

  function closeDeleteModal() {
    if (deletingId) return
    setDeleteModal(null)
  }

  function openDeleteDialog(row) {
    if (!row?.id) return
    const isSelf = authUser?.userId && row.id === authUser.userId
    if (isSelf) {
      setDeleteModal({ kind: 'self-blocked' })
      return
    }
    setDeleteModal({ kind: 'confirm', row })
  }

  async function confirmDeleteUser() {
    if (deleteModal?.kind !== 'confirm' || !deleteModal.row?.id) return
    const { row } = deleteModal
    setError(null)
    setDeletingId(row.id)
    try {
      await http.delete(`/api/admin/users/${row.id}`)
      await loadUsers()
      setDeleteModal(null)
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to delete user'
      setError(msg)
      setDeleteModal(null)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="page">
      <header className="pageHeader">
        <div className="pageHeaderRow">
          <div className="pageHeaderTitleGroup">
            <h1 className="pageTitle">All users</h1>
            <p className="pageSub">View registered accounts.</p>
          </div>

          <div className="pageHeaderActions">
            <button
              className="btn btnGhost btnWithIcon"
              type="button"
              onClick={handleExportPdf}
              disabled={loading || filteredRows.length === 0}
              title="Export current list to PDF"
            >
              <FileDown size={18} strokeWidth={1.75} aria-hidden />
              Export PDF
            </button>
            <button
              className="btn btnPrimary btnWithIcon"
              type="button"
              onClick={() => navigate('/admin/add-users', { state: { from: location.pathname } })}
            >
              <PlusCircle size={18} strokeWidth={1.75} aria-hidden />
              Add new user
            </button>
          </div>
        </div>
      </header>

      {error ? <div className="error">{error}</div> : null}

      <section className="card">
        <form
          className="formGrid"
          onSubmit={(event) => {
            event.preventDefault()
          }}
          style={{ marginBottom: 12 }}
        >
          <div className="resourcesFilterGrid">
            <label className="field">
              <span className="label">Search name</span>
              <input
                className="input"
                placeholder="e.g., Kavindu"
                value={nameQuery}
                onChange={(event) => setNameQuery(event.target.value)}
              />
            </label>

            <label className="field">
              <span className="label">Search email</span>
              <input
                className="input"
                placeholder="e.g., admin@campuscore.local"
                value={emailQuery}
                onChange={(event) => setEmailQuery(event.target.value)}
              />
            </label>

            <label className="field">
              <span className="label">Role</span>
              <select
                className="input"
                value={roleQuery}
                onChange={(event) => setRoleQuery(event.target.value)}
              >
                <option value="">All roles</option>
                {roleOptions.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </form>

        {loading ? (
          <p className="muted">Loading…</p>
        ) : filteredRows.length === 0 ? (
          <p className="muted">No users found.</p>
        ) : (
          <div className="table usersTable">
            <div className="tableHead">
              <div>Name</div>
              <div>Email</div>
              <div>Roles</div>
              <div style={{ textAlign: 'right' }}>Actions</div>
            </div>
            {filteredRows.map((r) => {
              const isSelf = authUser?.userId && r.id === authUser.userId
              return (
                <div className="tableRow" key={r.id || r.email}>
                  <div className="tableCellStrong">{r.name}</div>
                  <div className="tableCellMono">{r.email}</div>
                  <div className="tableCell">{formatRoles(r.roles)}</div>
                  <div className="tableRowActions">
                    <button
                      type="button"
                      className="btn btnGhost"
                      onClick={() => openEdit(r)}
                      title="Edit user"
                      aria-label={`Edit ${r.name || r.email}`}
                    >
                      <Pencil size={18} strokeWidth={1.75} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="btn btnGhost"
                      onClick={() => openDeleteDialog(r)}
                      disabled={isSelf || deletingId === r.id}
                      title={isSelf ? 'You cannot delete your own account' : 'Delete user'}
                      aria-label={`Delete ${r.name || r.email}`}
                      style={isSelf ? { opacity: 0.4 } : { color: '#991b1b' }}
                    >
                      <Trash2 size={18} strokeWidth={1.75} aria-hidden />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {deleteModal ? (
        <div
          className="adminModalOverlay adminDeleteUserOverlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeDeleteModal()
          }}
        >
          <div className="adminModal adminModalConfirm adminDeleteUserModal">
            <section className="card adminModalCard adminDeleteUserModalCard">
              {deleteModal.kind === 'self-blocked' ? (
                <>
                  <h2 className="adminDeleteUserTitle" id="delete-dialog-title">
                    Cannot delete user
                  </h2>
                  <p className="confirmDialogText">You cannot delete your own account from this list.</p>
                  <div className="confirmDialogActions">
                    <button type="button" className="btn btnPrimary adminDeleteUserOkBtn" onClick={closeDeleteModal}>
                      OK
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="adminDeleteUserTitle" id="delete-dialog-title">
                    Delete user?
                  </h2>
                  <p className="confirmDialogText">
                    Delete user{' '}
                    <strong>&quot;{deleteModal.row.name || deleteModal.row.email}&quot;</strong>? This cannot be undone.
                  </p>
                  <div className="confirmDialogActions">
                    <button
                      type="button"
                      className="btn btnGhost adminDeleteUserCancelBtn"
                      onClick={closeDeleteModal}
                      disabled={deletingId === deleteModal.row.id}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn btnDanger adminDeleteUserConfirmBtn"
                      onClick={confirmDeleteUser}
                      disabled={deletingId === deleteModal.row.id}
                    >
                      {deletingId === deleteModal.row.id ? 'Deleting…' : 'Delete user'}
                    </button>
                  </div>
                </>
              )}
            </section>
          </div>
        </div>
      ) : null}

      {editOpen ? (
        <div
          className="adminModalOverlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-user-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeEdit()
          }}
        >
          <div className="adminModal">
            <section className="card adminModalCard">
              <div className="adminModalCardTop">
                <div>
                  <h1 className="pageTitle" id="edit-user-title">
                    Edit user
                  </h1>
                  <p className="pageSub">Update name, email, roles, or set a new password.</p>
                </div>
                <button className="btn btnGhost" type="button" onClick={closeEdit} disabled={saving}>
                  Close
                </button>
              </div>

              <form className="formGrid" onSubmit={submitEdit} autoComplete="off">
                {actionError ? <div className="error">{actionError}</div> : null}

                <label className="field">
                  <span className="label">Name</span>
                  <input
                    className="input"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                    autoComplete="name"
                    disabled={saving}
                  />
                </label>

                <label className="field">
                  <span className="label">Email</span>
                  <input
                    className="input"
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    required
                    autoComplete="off"
                    disabled={saving}
                  />
                </label>

                <div className="field">
                  <span className="label">Roles</span>
                  <div className="roleCheckGrid">
                    {editRoleCheckboxList.map((role) => (
                      <label key={role} className="roleCheck">
                        <input
                          type="checkbox"
                          checked={editRoles.has(role)}
                          onChange={() => toggleEditRole(role)}
                          disabled={saving}
                        />
                        {role}
                      </label>
                    ))}
                  </div>
                </div>

                <label className="field">
                  <span className="label">New password (optional)</span>
                  <input
                    className="input"
                    type="password"
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Leave blank to keep current password"
                    disabled={saving}
                  />
                </label>

                <div className="formRow2" style={{ marginTop: 8 }}>
                  <button className="btn btnPrimary" type="submit" disabled={saving}>
                    {saving ? 'Saving…' : 'Save changes'}
                  </button>
                  <button className="btn btnGhost" type="button" onClick={closeEdit} disabled={saving}>
                    Cancel
                  </button>
                </div>
              </form>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  )
}
