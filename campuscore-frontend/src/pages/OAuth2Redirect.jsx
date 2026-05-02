import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { http } from '../api/http'
import { useAuth } from '../auth/AuthContext'
import { pickLandingPath } from '../auth/roles'

export default function OAuth2Redirect() {
  const location = useLocation()
  const navigate = useNavigate()
  const { setAuth, logout } = useAuth()
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false

    async function run() {
      const params = new URLSearchParams(location.search)
      const token = params.get('token')
      if (!token) {
        navigate('/signin', { replace: true })
        return
      }

      try {
        const res = await http.get('/api/auth/me', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        const data = res.data
        const user = {
          userId: data.userId,
          email: data.email,
          name: data.name,
          roles: data.roles ?? [],
        }

        if (cancelled) return
        setAuth({ token, user })

        navigate(pickLandingPath(user.roles), { replace: true })
      } catch (e) {
        if (cancelled) return
        logout()
        setError(e?.response?.data?.message || e?.message || 'Google sign-in failed')
      }
    }

    run()
    return () => {
      cancelled = true
    }
  }, [location.search, navigate, setAuth, logout])

  if (!error) {
    return <div className="page">Signing you in…</div>
  }

  return (
    <div className="page">
      <header className="pageHeader">
        <h1 className="pageTitle">Sign-in failed</h1>
        <p className="pageSub">{error}</p>
      </header>
    </div>
  )
}
