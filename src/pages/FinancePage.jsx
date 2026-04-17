import { useState } from 'react'
import FinanceOverview from './finance/FinanceOverview'
import PayrollView from './finance/PayrollView'
import ExpensesView from './finance/ExpensesView'
import CommissionsView from './finance/CommissionsView'
import PLReportView from './finance/PLReportView'

const VIEWS = [
  { key: 'overview', text: 'Overview', icon: '\u2302' },
  { key: 'payroll', text: 'Payroll', icon: '\uD83D\uDCB3' },
  { key: 'expenses', text: 'Overhead & Expenses', icon: '\uD83D\uDCCA' },
  { key: 'commissions', text: 'Commissions', icon: '\uD83D\uDCB0' },
  { key: 'pl', text: 'P&L Reports', icon: '\uD83D\uDCC8' },
]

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

  return (
    <>
      {/* Sidebar */}
      <aside className="w-[220px] bg-white border-r border-g100 p-6 flex flex-col gap-0.5 min-h-[calc(100vh-64px)] shrink-0">
        <div className="text-xs font-semibold text-g400 uppercase tracking-widest px-3 pb-1.5 pt-3.5">
          Finance
        </div>
        {VIEWS.map(view => (
          <button
            key={view.key}
            onClick={() => setActiveView(view.key)}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition text-left cursor-pointer w-full ${
              activeView === view.key
                ? 'bg-p100 text-p700 font-medium'
                : 'text-g600 hover:bg-g50 hover:text-p900'
            }`}
          >
            <span className="text-base">{view.icon}</span>
            {view.text}
          </button>
        ))}
      </aside>

      {/* Content */}
      <main className="flex-1 p-10 overflow-auto">
        <ActiveComponent />
      </main>
    </>
  )
}
