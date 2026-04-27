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
import DirectoryPage from './pages/hr/DirectoryPage'
import EmployeeProfilePage from './pages/hr/EmployeeProfilePage'
import EmployeeFormPage from './pages/hr/EmployeeFormPage'
import ContractsListPage from './pages/hr/ContractsListPage'
import ContractDetailPage from './pages/hr/ContractDetailPage'
import ContractFormPage from './pages/hr/ContractFormPage'
import DocumentsListPage from './pages/hr/DocumentsListPage'
import DocumentDetailPage from './pages/hr/DocumentDetailPage'
import DocumentTemplatesPage from './pages/hr/DocumentTemplatesPage'
import ClearancesListPage from './pages/hr/ClearancesListPage'
import ClearanceDetailPage from './pages/hr/ClearanceDetailPage'
import ClearanceCertificatePage from './pages/hr/ClearanceCertificatePage'
import OnboardingsListPage from './pages/hr/OnboardingsListPage'
import OnboardingDetailPage from './pages/hr/OnboardingDetailPage'
import MyOnboardingPage from './pages/hr/MyOnboardingPage'
import IssuesListPage from './pages/hr/IssuesListPage'
import IssueDetailPage from './pages/hr/IssueDetailPage'
import IssueFormPage from './pages/hr/IssueFormPage'
import MyIssuesPage from './pages/hr/MyIssuesPage'
import NotificationsPage from './pages/hr/NotificationsPage'
import ProjectsPage from './pages/ProjectsPage'
import CRMPage from './pages/CRMPage'
import ContactDetail from './pages/crm/ContactDetail'
import AdminPage from './pages/AdminPage'
import FinancePage from './pages/FinancePage'
import BillingPage from './pages/BillingPage'
import TimePage from './pages/TimePage'
import AcademyPage from './pages/AcademyPage'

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

        {/* Printable — chromeless */}
        <Route path="/hr/clearances/:id/certificate" element={
          <ProtectedRoute><ClearanceCertificatePage /></ProtectedRoute>
        } />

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
            <Route path="directory" element={<DirectoryPage />} />
            <Route path="directory/new" element={<EmployeeFormPage />} />
            <Route path="directory/:id" element={<EmployeeProfilePage />} />
            <Route path="directory/:id/edit" element={<EmployeeFormPage />} />
            <Route path="contracts" element={<ContractsListPage />} />
            <Route path="contracts/new" element={<ContractFormPage />} />
            <Route path="contracts/:id" element={<ContractDetailPage />} />
            <Route path="contracts/:id/edit" element={<ContractFormPage />} />
            <Route path="documents" element={<DocumentsListPage />} />
            <Route path="documents/templates" element={<DocumentTemplatesPage />} />
            <Route path="documents/:id" element={<DocumentDetailPage />} />
            <Route path="clearances" element={<ClearancesListPage />} />
            <Route path="clearances/:id" element={<ClearanceDetailPage />} />
            <Route path="onboardings" element={<OnboardingsListPage />} />
            <Route path="onboardings/:id" element={<OnboardingDetailPage />} />
            <Route path="my-onboarding" element={<MyOnboardingPage />} />
            <Route path="issues" element={<IssuesListPage />} />
            <Route path="issues/new" element={<IssueFormPage />} />
            <Route path="issues/:id" element={<IssueDetailPage />} />
            <Route path="my-issues" element={<MyIssuesPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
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

          {/* Time */}
          <Route path="time" element={<TimePage />} />

          {/* Academy */}
          <Route path="academy" element={<AcademyPage />} />

          {/* Admin */}
          <Route path="admin/*" element={<AdminPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
