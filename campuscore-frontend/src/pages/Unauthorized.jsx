import { Link } from 'react-router-dom'

export default function Unauthorized() {
  return (
    <main className="auth">
      <header className="authHeader">
        <div className="badge">CampusCore</div>
        <h1 className="authTitle">Unauthorized</h1>
        <p className="authSubtitle">You don’t have access to that page.</p>

        <div className="homeActions">
          <Link className="btn btnPrimary" to="/">
            Go home
          </Link>
          <Link className="btn btnGhost" to="/signin">
            Sign in
          </Link>
        </div>
      </header>
    </main>
  )
}
