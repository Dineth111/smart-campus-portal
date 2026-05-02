import './App.css'
import { Navigate, Route, Routes } from 'react-router-dom'
import RequireAuth from './components/RequireAuth.jsx'
import RequireRole from './components/RequireRole.jsx'
import SignIn from './pages/signin.jsx'
import Unauthorized from './pages/Unauthorized.jsx'
import OAuth2Redirect from './pages/OAuth2Redirect.jsx'
import NotificationsPage from './pages/NotificationsPage.jsx'
import AdminLayout from './pages/dashboards/admin/AdminLayout.jsx'
import AdminAddUsers from './pages/dashboards/admin/AdminAddUsers.jsx'
import AdminAllUsers from './pages/dashboards/admin/AdminAllUsers.jsx'
import AdminOverview from './pages/dashboards/admin/AdminOverview.jsx'
import LecturerDashboard from './pages/dashboards/LecturerDashboard.jsx'
import LecturerAddTicketPage from './pages/dashboards/LecturerAddTicketPage.jsx'
import LecturerTicketRespondPage from './pages/dashboards/LecturerTicketRespondPage.jsx'
import LecturerLayout from './pages/dashboards/LecturerLayout.jsx'
import ManagerDashboard from './pages/dashboards/ManagerDashboard.jsx'
import ManagerLayout from './pages/dashboards/ManagerLayout.jsx'
import ManagerTicketsPage from './pages/dashboards/ManagerTicketsPage.jsx'
import TechnicianDashboard from './pages/dashboards/TechnicianDashboard.jsx'
import TechnicianLayout from './pages/dashboards/TechnicianLayout.jsx'
import TechnicianMaintenancePage from './pages/dashboards/TechnicianMaintenancePage.jsx'
import ResourceList from './pages/ResourceList.jsx'
import ResourceDetail from './pages/ResourceDetail.jsx'
import CreateResource from './pages/CreateResource.jsx'
import EditResource from './pages/EditResource.jsx'
import BookingsPage from './pages/BookingsPage.jsx'
import BookingsEntry from './pages/BookingsEntry.jsx'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/signin" replace />} />
      <Route path="/signin" element={<SignIn />} />
      <Route path="/signup" element={<Navigate to="/signin" replace />} />
      <Route path="/oauth2/redirect" element={<OAuth2Redirect />} />
      <Route path="/unauthorized" element={<Unauthorized />} />

      <Route element={<RequireAuth />}>
          <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/resources" element={<ResourceList />} />
        <Route path="/resources/:id" element={<ResourceDetail />} />
        <Route element={<RequireRole anyOf={['ADMIN', 'STUDENT', 'LECTURE', 'LECTURER', 'TECHNICIAN', 'MANAGER']} />}>
          <Route path="/bookings" element={<BookingsEntry />} />
        </Route>

        <Route element={<RequireRole anyOf={['ADMIN']} />}>
          <Route path="/admin/dashboard" element={<Navigate to="/admin" replace />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="overview" replace />} />
            <Route path="overview" element={<AdminOverview />} />
            <Route path="add-users" element={<AdminAddUsers />} />
            <Route path="all-users" element={<AdminAllUsers />} />

            <Route path="resources" element={<ResourceList />} />
            <Route path="resources/new" element={<CreateResource />} />
            <Route path="resources/:id" element={<ResourceDetail />} />
            <Route path="resources/:id/edit" element={<EditResource />} />
            <Route path="bookings" element={<BookingsPage />} />

            <Route path="add-resource" element={<Navigate to="resources/new" replace />} />
            <Route path="create-resource" element={<Navigate to="resources/new" replace />} />
            <Route path="resources/create" element={<Navigate to="resources/new" replace />} />
          </Route>
        </Route>
        <Route element={<RequireRole anyOf={['MANAGER']} />}>
          <Route path="/manager" element={<ManagerLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<ManagerDashboard />} />
            <Route path="tickets" element={<ManagerTicketsPage />} />
            <Route path="bookings" element={<BookingsPage />} />
          </Route>
        </Route>
        <Route element={<RequireRole anyOf={['TECHNICIAN']} />}>
          <Route path="/technician" element={<TechnicianLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<TechnicianDashboard />} />
            <Route path="facilities" element={<ResourceList />} />
            <Route path="maintenance" element={<TechnicianMaintenancePage />} />
            <Route path="notifications" element={<NotificationsPage />} />
          </Route>
        </Route>
        <Route element={<RequireRole anyOf={['LECTURE', 'LECTURER']} />}>
          <Route path="/lecture/dashboard" element={<Navigate to="/lecturer/dashboard" replace />} />
          <Route path="/lecturer" element={<LecturerLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<LecturerDashboard />} />
            <Route path="resources" element={<ResourceList />} />
            <Route path="resources/:id" element={<ResourceDetail />} />
            <Route path="bookings" element={<BookingsPage />} />
            <Route path="add-ticket" element={<LecturerAddTicketPage />} />
            <Route path="ticket-respond" element={<LecturerTicketRespondPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  )
}

export default App

