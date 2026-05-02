/**
 * Sign-in page: email/password posts to /api/auth/login via AuthContext.login;
 * on success, sends the user to the route they tried to open (location.state.from) or pickLandingPath(roles).
 * Google uses the backend OAuth2 redirect (full page navigation), which returns a JWT on the redirect URL.
 */
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { pickLandingPath } from '../auth/roles'

/** Shown in the credential dialog whenever sign-in cannot complete (wrong password or no campus role, etc.). */
const SIGN_IN_DENIED_MESSAGE =
  'We could not sign you in. Check your email and password. If those are correct, your account must be created by an administrator and assigned one of these roles: Admin, Manager, Lecturer, Technician, or Student. Contact your administrator if you still need access.'

/** Google "G" logo for the OAuth button (pure SVG). */
function GoogleMark() {
  return (
    <svg className="authSplitGoogleIcon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  )
}

/** Toggle visibility icon for the password field. */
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

export default function SignIn() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  /** Spring Boot base URL for OAuth (must match CORS / OAuth redirect config). */
  const backendOrigin = import.meta.env.VITE_BACKEND_ORIGIN || 'http://localhost:8081'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dialogMessage, setDialogMessage] = useState('')

  function showCredentialDialog(message) {
    setDialogMessage(message || SIGN_IN_DENIED_MESSAGE)
    setDialogOpen(true)
  }

  useEffect(() => {
    const q = new URLSearchParams(location.search)
    const raw = q.get('loginError')
    if (!raw) return
    let text = SIGN_IN_DENIED_MESSAGE
    try {
      const decoded = decodeURIComponent(raw)?.trim()
      // OAuth redirect uses the same wording; tolerate older short placeholders.
      if (decoded && !['Invalid credentials.', 'oauth', '1'].includes(decoded)) {
        text = decoded
      }
    } catch {
      text = raw
    }
    showCredentialDialog(text)
    navigate(location.pathname, { replace: true, state: location.state })
  }, [location.pathname, location.search, location.state, navigate])

  async function onSubmit(e) {
    e.preventDefault()
    setLoading(true)
    try {
      const user = await login(email, password)
      // RequireAuth stores the protected URL here when redirecting unauthenticated users to sign-in.
      const from = location.state?.from?.pathname
      navigate(from || pickLandingPath(user.roles), { replace: true })
    } catch (err) {
      const status = err?.response?.status
      const serverMsg = err?.response?.data?.message
      const msg =
        status === 401
          ? SIGN_IN_DENIED_MESSAGE
          : serverMsg || err?.message || 'Something went wrong. Try again shortly or contact your administrator.'
      showCredentialDialog(msg)
      setLoading(false)
    }
  }

  return (
    <main className="authSplitPage" aria-label="Sign in to CampusCore">
      <div className="authSplitCard">
        <section className="authSplitArtCol" aria-hidden="true">
          <img className="authSplitArtLogo" src="/favicon.png" alt="" />
          <p className="authSplitEyebrow">Nice to see you again</p>
          <h2 className="authSplitWelcome">Welcome back!</h2>
        </section>

        <section className="authSplitFormCol" aria-label="Log in form">
          <h1 className="authSplitHeading">Log in.</h1>
          <p className="authSplitSub">
            Log in with the email and password you use for your account.
          </p>

          <form className="authSplitForm" onSubmit={onSubmit} noValidate>
            <label className="authHeroField">
              <span className="authHeroLabel">Enter your email address</span>
              <input
                className="authHeroInput authSplitInput"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                required
              />
            </label>

            <label className="authHeroField">
              <span className="authHeroLabel">Enter your password</span>
              <div className="authHeroInputWrap">
                <input
                  className="authHeroInput hasIcon authSplitInput"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="At least 8 characters"
                  required
                />
                <button
                  className="authHeroIconBtn"
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  <EyeIcon off={showPassword} />
                </button>
              </div>
            </label>

            <div className="authSplitForgotRow">
              <a className="authHeroLink" href="#forgot" onClick={(e) => e.preventDefault()}>
                Forgot password?
              </a>
            </div>

            <button className="authHeroBtn authSplitBtnBlock" type="submit" disabled={loading}>
              {loading ? 'Signing in…' : 'Log in'}
            </button>

            {/* Full redirect to Spring Security OAuth2; success handler on server sends user back with ?token= */}
            <button
              className="authHeroBtn authHeroBtnSecondary authSplitGoogle"
              type="button"
              onClick={() => {
                window.location.assign(`${backendOrigin}/oauth2/authorization/google`)
              }}
            >
              <GoogleMark />
              Sign in with Google
            </button>

            <p className="authSplitRegister">Need an account? Your administrator can create one for you.</p>
          </form>
        </section>
      </div>

      {dialogOpen ? (
        <div
          className="authCredentialDialogOverlay"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="authCredentialDialogTitle"
          aria-describedby="authCredentialDialogDesc"
        >
          <div className="authCredentialDialog">
            <h2 id="authCredentialDialogTitle" className="authCredentialDialogTitle">
              Unable to sign in
            </h2>
            <p id="authCredentialDialogDesc" className="authCredentialDialogBody">
              {dialogMessage}
            </p>
            <button type="button" className="authHeroBtn authCredentialDialogOk" onClick={() => setDialogOpen(false)}>
              OK
            </button>
          </div>
        </div>
      ) : null}
    </main>
  )
}
