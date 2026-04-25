import { useState } from 'react'
import { LayoutDashboard, Users, Receipt, Award, BarChart3 } from 'lucide-react'
import Sidebar from '../components/layout/Sidebar'
import FinanceOverview from './finance/FinanceOverview'
import PayrollView from './finance/PayrollView'
import ExpensesView from './finance/ExpensesView'
import CommissionsView from './finance/CommissionsView'
import PLReportView from './finance/PLReportView'

const VIEW_COMPONENTS = {
  overview: FinanceOverview,
  payroll: PayrollView,
  expenses: ExpensesView,
  commissions: CommissionsView,
  pl: PLReportView,
}

export default function FinancePage() {
  const [activeView, setActiveView] = useState('overview')

  const ActiveComponent = VIEW_COMPONENTS[activeView]

  const SIDEBAR = [
    { key: 'overview',    text: 'Overview',             icon: <LayoutDashboard size={16} />, onClick: () => setActiveView('overview'),    active: activeView === 'overview' },
    { key: 'payroll',     text: 'Payroll',              icon: <Users size={16} />,           onClick: () => setActiveView('payroll'),     active: activeView === 'payroll' },
    { key: 'expenses',    text: 'Overhead & Expenses',  icon: <Receipt size={16} />,         onClick: () => setActiveView('expenses'),    active: activeView === 'expenses' },
    { key: 'commissions', text: 'Commissions',          icon: <Award size={16} />,           onClick: () => setActiveView('commissions'), active: activeView === 'commissions' },
    { key: 'pl',          text: 'P&L Reports',          icon: <BarChart3 size={16} />,       onClick: () => setActiveView('pl'),          active: activeView === 'pl' },
  ]

  return (
    <>
      <Sidebar label="Finance" items={SIDEBAR} />
      <main className="flex-1 p-10 overflow-auto">
        <ActiveComponent />
      </main>
    </>
  )
}
