import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from './store/authStore'
import LoginPage from './pages/LoginPage'
import PortalLayout from './components/layout/PortalLayout'
import HRPage from './pages/HRPage'
import HomePage from './pages/hr/HomePage'
import OrgPage from './pages/hr/OrgPage'
import AnnouncementsPage from './pages/hr/AnnouncementsPage'
import TimesheetPage from './pages/hr/TimesheetPage'
import LeavePage from './pages/hr/LeavePage'
import HistoryPage from './pages/hr/HistoryPage'
import ProjectsPage from './pages/ProjectsPage'
import CRMPage from './pages/CRMPage'
import ContactDetail from './pages/crm/ContactDetail'
import AdminPage from './pages/AdminPage'
import SharelyPage from './pages/SharelyPage'
import FinancePage from './pages/FinancePage'
import BillingPage from './pages/BillingPage'
import PlaceholderPage from './pages/PlaceholderPage'

function ProtectedRoute({ children }) {
  const { user, loading } = useAuthStore()
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-p50">
        <div className="text-center">
          <div className="text-2xl font-bold text-p600 mb-2">MAGS<span className="text-xs align-super text-p400">&trade;</span></div>
          <div className="text-sm text-g400">Loading portal...</div>
        </div>
      </div>
    )
  }
  return user ? children : <Navigate to="/login" replace />
}

export default function App() {
  const initialize = useAuthStore(s => s.initialize)

  useEffect(() => {
    initialize()
  }, [initialize])

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route path="/" element={
          <ProtectedRoute>
            <PortalLayout />
          </ProtectedRoute>
        }>
          <Route index element={<Navigate to="/hr" replace />} />

          {/* HR */}
          <Route path="hr" element={<HRPage />}>
            <Route index element={<HomePage />} />
            <Route path="announcements" element={<AnnouncementsPage />} />
            <Route path="org" element={<OrgPage />} />
            <Route path="timesheet" element={<TimesheetPage />} />
            <Route path="leave" element={<LeavePage />} />
            <Route path="history" element={<HistoryPage />} />
          </Route>

          {/* Projects */}
          <Route path="projects" element={<ProjectsPage />} />

          {/* CRM */}
          <Route path="crm" element={<CRMPage />} />
          <Route path="crm/:id" element={<ContactDetail />} />

          {/* Finance */}
          <Route path="finance" element={<FinancePage />} />

          {/* Billing */}
          <Route path="billing" element={<BillingPage />} />

          {/* Whiteboard */}
          <Route path="whiteboard" element={<PlaceholderPage title="Whiteboard" />} />

          {/* Sharely */}
          <Route path="sharely" element={<SharelyPage />} />

          {/* Admin */}
          <Route path="admin/*" element={<AdminPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
