import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import NotificationBell from '../../components/NotificationBell'

function DashboardIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16">
      <path
        fill="currentColor"
        d="M3 3h8v8H3V3Zm10 0h8v5h-8V3ZM3 13h5v8H3v-8Zm7 0h11v8H10v-8Z"
      />
    </svg>
  )
}

function ResourceIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16">
      <path
        fill="currentColor"
        d="M12 3 2 8v2h20V8L12 3Zm-7 9h2v6H5v-6Zm4 0h2v6H9v-6Zm4 0h2v6h-2v-6Zm4 0h2v6h-2v-6ZM3 20h18v2H3v-2Z"
      />
    </svg>
  )
}

function BookingIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16">
      <path
        fill="currentColor"
        d="M7 2h2v2h6V2h2v2h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h3V2Zm13 8H4v10h16V10Zm-2 4v2h-4v-2h4Z"
      />
    </svg>
  )
}

function AddTicketIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16">
      <path
        fill="currentColor"
        d="M4 4a2 2 0 0 1 2-2h9l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4Zm2 0v16h10v-8h-3a2 2 0 0 1-2-2V4H6Zm3 11v2h2v-2H9Zm0-4h2V9H9v2Zm0-3h2V6H9v1Z"
      />
    </svg>
  )
}

function TicketRespondIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16">
      <path
        fill="currentColor"
        d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2Zm0 14H6l-2 2V4h16v12ZM7 9h2v2H7V9Zm4 0h6v2h-6V9ZM7 13h10v2H7v-2Z"
      />
    </svg>
  )
}

function SidebarItem({ to, children, icon, end = false }) {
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
 * Shared chrome for all /lecturer/* pages: sidebar, top bar, notifications (matches Lecturer dashboard).
 */
export default function LecturerLayout() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  const handleSignOut = () => {
    logout()
    navigate('/signin', { replace: true })
  }

  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Lecturer navigation">
        <div className="sidebarHeader">
          <img className="adminLogo" src="/favicon.png" alt="CampusCore" />
        </div>

        <nav className="nav">
          <SidebarItem to="/lecturer/dashboard" end icon={<DashboardIcon />}>
            Dashboard
          </SidebarItem>
          <SidebarItem to="/lecturer/resources" icon={<ResourceIcon />}>
            Resources
          </SidebarItem>
          <SidebarItem to="/lecturer/bookings" icon={<BookingIcon />}>
            Bookings
          </SidebarItem>
          <SidebarItem to="/lecturer/add-ticket" icon={<AddTicketIcon />}>
            Add Ticket
          </SidebarItem>
          <SidebarItem to="/lecturer/ticket-respond" icon={<TicketRespondIcon />}>
            Ticket Respond
          </SidebarItem>
        </nav>

        <div className="sidebarFooter">
          <button type="button" className="btn btnGhost" onClick={handleSignOut}>
            Sign out
          </button>
        </div>
      </aside>

      <div className="adminMain" aria-label="Lecturer workspace">
        <header className="adminTopbar" aria-label="Top navigation">
          <div className="adminTopbarTitle">Lecturer</div>
          <div className="adminTopbarRight">
            {user?.email ? <span className="adminTopbarEmail">{user.email}</span> : null}
            <NotificationBell />
          </div>
        </header>
        <section className="content" aria-label="Lecturer content">
          <Outlet />
        </section>
      </div>
    </div>
  )
}
