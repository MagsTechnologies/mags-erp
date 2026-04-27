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
import ShiftsPage from './pages/hr/ShiftsPage'
import ProjectsPage from './pages/ProjectsPage'
import CRMPage from './pages/CRMPage'
import ContactDetail from './pages/crm/ContactDetail'
import AdminPage from './pages/AdminPage'
import FinancePage from './pages/FinancePage'
import BillingPage from './pages/BillingPage'

function ProtectedRoute({ children }) {
  const { user, loading } = useAuthStore()
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--gradient-hero)' }}>
        <div className="text-center">
          <img src="/mags-logo.png" alt="MAGS" style={{ height: 40, margin: '0 auto 12px', display: 'block' }} />
          <div className="text-sm text-g600">Loading portal…</div>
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
          <Route index element={<Navigate to="/home" replace />} />

          {/* Home (top-level) */}
          <Route path="home" element={<main className="flex-1 p-10 overflow-auto"><HomePage /></main>} />

          {/* HR */}
          <Route path="hr" element={<HRPage />}>
            <Route index element={<Navigate to="/hr/announcements" replace />} />
            <Route path="announcements" element={<AnnouncementsPage />} />
            <Route path="org" element={<OrgPage />} />
            <Route path="timesheet" element={<TimesheetPage />} />
            <Route path="shifts" element={<ShiftsPage />} />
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

          {/* Admin */}
          <Route path="admin/*" element={<AdminPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
