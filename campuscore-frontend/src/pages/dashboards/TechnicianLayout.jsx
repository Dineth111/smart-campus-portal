import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Building2,
  ClipboardList,
  LayoutGrid,
} from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import NotificationBell from '../../components/NotificationBell'

function TechnicianNavItem({ to, end, icon, children }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) => `navItem ${isActive ? 'navItemActive' : ''}`}
    >
      <span className="lecturerSideItem">
        <span className="lecturerSideIcon" aria-hidden="true">
          {icon}
        </span>
        <span>{children}</span>
      </span>
    </NavLink>
  )
}

/**
 * SmartCampus technician shell: sidebar + main workspace.
 */
export default function TechnicianLayout() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  const handleSignOut = () => {
    logout()
    navigate('/signin', { replace: true })
  }

  const iconSize = 18
  const iconProps = { size: iconSize, strokeWidth: 2 }

  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Technician navigation">
        <div className="sidebarHeader">
          <img className="adminLogo" src="/favicon.png" alt="CampusCore" />
        </div>

        <nav className="nav" aria-label="Primary">
          <TechnicianNavItem to="/technician/dashboard" end icon={<LayoutGrid {...iconProps} />}>
            Dashboard
          </TechnicianNavItem>
          <TechnicianNavItem to="/technician/facilities" icon={<Building2 {...iconProps} />}>
            Facilities &amp; Assets
          </TechnicianNavItem>
          <TechnicianNavItem to="/technician/maintenance" icon={<ClipboardList {...iconProps} />}>
            View tickets
          </TechnicianNavItem>
        </nav>

        <div className="sidebarFooter">
          <button type="button" className="btn btnGhost" onClick={handleSignOut}>
            Sign out
          </button>
        </div>
      </aside>

      <div className="adminMain" aria-label="Technician workspace">
        <header className="adminTopbar" aria-label="Top navigation">
          <div className="adminTopbarTitle" aria-hidden="true" />
          <div className="adminTopbarRight">
            {user?.email ? <span className="adminTopbarEmail">{user.email}</span> : null}
            <NotificationBell />
          </div>
        </header>
        <section className="content" aria-label="Page content">
          <Outlet />
        </section>
      </div>
    </div>
  )
}
