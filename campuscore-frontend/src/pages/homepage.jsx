import '../App.css'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { pickLandingPath } from '../auth/roles'

export default function Homepage() {
  const navigate = useNavigate()
  const { isAuthenticated, user, logout } = useAuth()

  const handleSignOut = () => {
    logout()
    navigate('/signin', { replace: true })
  }

  return (
    <main className="home">
      <header className="homeHeader">
        <div className="badge">CampusCore</div>
        <h1 className="homeTitle">Smart campus support, simplified</h1>
        <p className="homeSubtitle">
          Sign in to access your role-based dashboard. New accounts are created by an administrator.
        </p>

        <div className="homeActions">
          {!isAuthenticated ? (
            <>
              <Link className="btn btnPrimary" to="/signin">
                Sign in
              </Link>
            </>
          ) : (
            <>
              <span className="badge">Signed in as {user?.name || user?.email}</span>
              <Link className="btn btnPrimary" to={pickLandingPath(user?.roles)}>
                Go to dashboard
              </Link>
              <button className="btn btnGhost" onClick={handleSignOut}>
                Sign out
              </button>
            </>
          )}
        </div>
      </header>

      <section className="homeGrid" aria-label="Highlights">
        <article className="card">
          <h2>Role-based access</h2>
          <p>Admins, managers, technicians, lecturers, and students land in the right place after login.</p>
        </article>
        <article className="card">
          <h2>Admin-managed accounts</h2>
          <p>Admins create student and staff accounts; everyone signs in from the same login page.</p>
        </article>
        <article className="card">
          <h2>Secure role access</h2>
          <p>Each role sees the right dashboards and tools after sign-in.</p>
        </article>
      </section>
    </main>
  )
}

