import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Boxes,
  CalendarDays,
  LayoutDashboard,
  Users,
} from 'lucide-react'
import { useAuth } from '../../../auth/AuthContext'
import NotificationBell from '../../../components/NotificationBell'

const sideIcon = { size: 18, strokeWidth: 1.75, 'aria-hidden': true }

function AdminTopBar() {
  const { user } = useAuth()
  return (
    <header className="adminTopbar" aria-label="Top navigation">
      <div className="adminTopbarTitle">CampusCore</div>
      <div className="adminTopbarRight">
        {user?.email ? <span className="adminTopbarEmail">{user.email}</span> : null}
        <NotificationBell />
      </div>
    </header>
  )
}

function NavItem({ to, children, end = false, activeMatch, icon: Icon }) {
  const location = useLocation()
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) => {
        const active = activeMatch ? activeMatch(location.pathname) : isActive
        return `navItem ${active ? 'navItemActive' : ''}`
      }}
    >
      <span className="lecturerSideItem">
        {Icon ? (
          <span className="lecturerSideIcon" aria-hidden="true">
            <Icon {...sideIcon} />
          </span>
        ) : null}
        <span>{children}</span>
      </span>
    </NavLink>
  )
}

export default function AdminLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { logout } = useAuth()

  const [userCreatedOpen, setUserCreatedOpen] = useState(false)
  const [userCreatedMessage, setUserCreatedMessage] = useState('User created successfully.')

  const [userUpdatedOpen, setUserUpdatedOpen] = useState(false)
  const [userUpdatedMessage, setUserUpdatedMessage] = useState('User updated successfully.')

  useEffect(() => {
    const st = location.state
    if (!st || typeof st !== 'object') return

    if (st.userCreated) {
      setUserCreatedOpen(true)
      if (st.userCreatedMessage) {
        setUserCreatedMessage(String(st.userCreatedMessage))
      } else {
        setUserCreatedMessage('User created successfully.')
      }
      navigate(
        { pathname: location.pathname, search: location.search, hash: location.hash },
        { replace: true, state: null },
      )
      return
    }

    if (st.userUpdated) {
      setUserUpdatedOpen(true)
      if (st.userUpdatedMessage) {
        setUserUpdatedMessage(String(st.userUpdatedMessage))
      } else {
        setUserUpdatedMessage('User updated successfully.')
      }
      navigate(
        { pathname: location.pathname, search: location.search, hash: location.hash },
        { replace: true, state: null },
      )
    }
  }, [location, navigate])

  const handleSignOut = () => {
    logout()
    navigate('/signin', { replace: true })
  }

  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Admin navigation">
        <div className="sidebarHeader">
          <img className="adminLogo" src="/favicon.png" alt="CampusCore" />
        </div>

        <nav className="nav">
          <NavItem to="/admin/overview" end icon={LayoutDashboard}>
            Dashboard
          </NavItem>
          <NavItem to="/admin/all-users" icon={Users}>
            All users
          </NavItem>
          <NavItem to="/admin/bookings" icon={CalendarDays}>
            Bookings
          </NavItem>
          <NavItem
            to="/admin/resources"
            icon={Boxes}
            activeMatch={(p) =>
              p === '/admin/resources' ||
              (p.startsWith('/admin/resources/') && !p.startsWith('/admin/resources/new'))
            }
          >
            Manage resources
          </NavItem>
        </nav>

        <div className="sidebarFooter">
          <button className="btn btnGhost" onClick={handleSignOut}>
            Sign out
          </button>
        </div>
      </aside>

      <div className="adminMain" aria-label="Admin workspace">
        <AdminTopBar />
        <section className="content" aria-label="Admin content">
          <Outlet />
        </section>
      </div>

      {userCreatedOpen ? (
        <div
          className="adminModalOverlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-created-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setUserCreatedOpen(false)
          }}
        >
          <div className="adminModal adminModalConfirm">
            <section className="card adminModalCard" style={{ padding: '1.1rem 1.15rem' }}>
              <h2 className="pageTitle" id="user-created-title" style={{ fontSize: '1.15rem' }}>
                User created
              </h2>
              <p className="confirmDialogText">{userCreatedMessage}</p>
              <div className="confirmDialogActions">
                <button type="button" className="btn btnPrimary" onClick={() => setUserCreatedOpen(false)}>
                  OK
                </button>
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {userUpdatedOpen ? (
        <div
          className="adminModalOverlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-updated-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setUserUpdatedOpen(false)
          }}
        >
          <div className="adminModal adminModalConfirm">
            <section className="card adminModalCard" style={{ padding: '1.1rem 1.15rem' }}>
              <h2 className="pageTitle" id="user-updated-title" style={{ fontSize: '1.15rem' }}>
                User updated
              </h2>
              <p className="confirmDialogText">{userUpdatedMessage}</p>
              <div className="confirmDialogActions">
                <button type="button" className="btn btnPrimary" onClick={() => setUserUpdatedOpen(false)}>
                  OK
                </button>
              </div>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  )
}
