/**
 * Admin modal: create a campus user (student, technician, lecturer, or manager).
 * POST /api/admin/users with JWT role ADMIN; on success navigates back with state for a “created” toast.
 * Route: /admin/add-users (overlay); `from` in location.state preserves the return path (e.g. overview).
 */
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { http } from '../../../api/http'

export default function AdminAddUsers() {
  const navigate = useNavigate()
  const location = useLocation()
  /** Where to return when closing or after a successful create (set by navigate(..., { state: { from } })). */
  const from = location.state?.from

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [role, setRole] = useState('STUDENT')
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  /**
   * Brief readOnly on real fields stops the browser pre-filling this “new user” form with the admin’s credentials.
   * Unlocks after a short timeout once the route is shown.
   */
  const [autofillLocked, setAutofillLocked] = useState(true)

  function EyeIcon({ off = false }) {
    return off ? (
      <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
        <path
          fill="currentColor"
          d="M2.1 3.5 3.5 2.1 21.9 20.5 20.5 21.9l-3.1-3.1c-1.6.7-3.4 1.2-5.4 1.2-4.9 0-9-2.8-11.5-7 1-1.7 2.3-3.2 3.9-4.3L2.1 3.5Zm9.9 4.2 6.5 6.5c.3-.7.5-1.4.5-2.2 0-3.9-3.1-7-7-7-.8 0-1.6.2-2.2.5l2.2 2.2Zm-5.1-5.1c1.6-.7 3.3-1.1 5.1-1.1 4.9 0 9 2.8 11.5 7-1 1.7-2.3 3.2-3.9 4.3l-1.7-1.7c.2-.5.3-1 .3-1.6 0-3.9-3.1-7-7-7-.6 0-1.1.1-1.6.3L6.9 2.6Z"
        />
      </svg>
    ) : (
      <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
        <path
          fill="currentColor"
          d="M12 5c5 0 9.3 3 11.5 7-2.2 4-6.5 7-11.5 7S2.7 16 0.5 12C2.7 8 7 5 12 5Zm0 2c-3.9 0-7.2 2.2-9.2 5 2 2.8 5.3 5 9.2 5s7.2-2.2 9.2-5c-2-2.8-5.3-5-9.2-5Zm0 2.2a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6Z"
        />
      </svg>
    )
  }

  /** Clear fields whenever the modal route is re-entered (location.key changes). */
  function resetForm() {
    setName('')
    setEmail('')
    setPassword('')
    setConfirmPassword('')
    setRole('STUDENT')
    setError(null)
    setLoading(false)
    setShowPassword(false)
    setShowConfirmPassword(false)
  }

  useEffect(() => {
    resetForm()
    setAutofillLocked(true)
    const t = setTimeout(() => setAutofillLocked(false), 150)
    return () => clearTimeout(t)
  }, [location.key])

  function closeModal() {
    navigate(typeof from === 'string' && from.length ? from : '/admin', { replace: true })
  }

  /** Replace current entry so “back” does not reopen the modal; pass state for AdminLayout success message. */
  function completeCreateAndReturn() {
    const dest = typeof from === 'string' && from.length ? from : '/admin'
    navigate(dest, { replace: true, state: { userCreated: true, userCreatedMessage: 'User created successfully.' } })
  }

  /** Validates passwords, then creates one user with a single role (backend normalizes role strings). */
  async function createUser(e) {
    e.preventDefault()
    setError(null)

    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }

    setLoading(true)
    try {
      // AdminUserController → UserService.createUserByAdmin (cannot create ADMIN via this API).
      await http.post('/api/admin/users', {
        name,
        email,
        password,
        roles: [role],
      })
      completeCreateAndReturn()
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to create user'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="adminModalOverlay"
      role="dialog"
      aria-modal="true"
      // Click on dimmed backdrop closes; clicks on the card do not bubble to overlay.
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeModal()
      }}
    >
      <div className="adminModal">
        <section className="card adminModalCard">
          <div className="adminModalCardTop">
            <div>
              <h1 className="pageTitle">Add users</h1>
              <p className="pageSub">Create student, technician, lecturer, or manager accounts.</p>
            </div>

            <button className="btn btnGhost" type="button" onClick={closeModal}>
              Close
            </button>
          </div>

          <form className="formGrid" onSubmit={createUser} autoComplete="off">
            {/* Decoy fields reduce aggressive browser autofill mapping real inputs to “login” credentials. */}
            <input style={{ display: 'none' }} tabIndex={-1} autoComplete="username" />
            <input style={{ display: 'none' }} tabIndex={-1} type="password" autoComplete="current-password" />

            <label className="field">
              <span className="label">Name</span>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="off"
                readOnly={autofillLocked}
                required
              />
            </label>

            <label className="field">
              <span className="label">Email</span>
              <input
                className="input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                name="new-user-email"
                autoComplete="off"
                autoCapitalize="none"
                readOnly={autofillLocked}
                required
              />
            </label>

            <div className="formRow2">
              <label className="field">
                <span className="label">Password</span>
                <div className="inputWrap">
                  <input
                    className="input hasIcon"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    name="new-user-password"
                    autoComplete="new-password"
                    readOnly={autofillLocked}
                    required
                  />
                  <button
                    className="inputIconBtn"
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    <EyeIcon off={showPassword} />
                  </button>
                </div>
              </label>

              <label className="field">
                <span className="label">Confirm password</span>
                <div className="inputWrap">
                  <input
                    className="input hasIcon"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    name="new-user-confirm-password"
                    autoComplete="new-password"
                    readOnly={autofillLocked}
                    required
                  />
                  <button
                    className="inputIconBtn"
                    type="button"
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    onClick={() => setShowConfirmPassword((v) => !v)}
                  >
                    <EyeIcon off={showConfirmPassword} />
                  </button>
                </div>
              </label>
            </div>

            <label className="field">
              <span className="label">Role</span>
              <select className="input" value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="STUDENT">Student</option>
                <option value="TECHNICIAN">Technician</option>
                <option value="LECTURE">Lecturer</option>
                <option value="MANAGER">Manager</option>
              </select>
            </label>

            {error ? <div className="error">{error}</div> : null}

            <div className="formActions">
              <button className="btn btnPrimary" type="submit" disabled={loading}>
                {loading ? 'Creating…' : 'Create user'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  )
}
