import { useState } from 'react'
import InvoiceList from './billing/InvoiceList'
import InvoiceEditor from './billing/InvoiceEditor'
import ClientsView from './billing/ClientsView'

const BADGE_COUNTS = {
  all: 6,
  draft: 2,
  sent: 2,
  paid: 1,
  overdue: 1,
}

const SIDEBAR_ITEMS = [
  { key: 'all', text: 'All Invoices', icon: '\uD83D\uDCCB', badge: BADGE_COUNTS.all },
  { key: 'draft', text: 'Drafts', icon: '\uD83D\uDCC4', badge: BADGE_COUNTS.draft },
  { key: 'sent', text: 'Sent', icon: '\uD83D\uDCE8', badge: BADGE_COUNTS.sent },
  { key: 'paid', text: 'Paid', icon: '\u2705', badge: BADGE_COUNTS.paid },
  { key: 'overdue', text: 'Overdue', icon: '\u26A0\uFE0F', badge: BADGE_COUNTS.overdue },
  { divider: true },
  { key: 'new', text: 'New Invoice', icon: '\u2795' },
  { key: 'clients', text: 'Clients', icon: '\uD83C\uDFE2' },
]

export default function BillingPage() {
  const [activeView, setActiveView] = useState('all')
  const [selectedInvoice, setSelectedInvoice] = useState(null)

  function handleViewInvoice(inv) {
    setSelectedInvoice(inv)
    setActiveView('editor')
  }

  function handleBack() {
    setSelectedInvoice(null)
    setActiveView('all')
  }

  function renderContent() {
    if (activeView === 'editor') {
      return <InvoiceEditor invoice={selectedInvoice} onBack={handleBack} />
    }
    if (activeView === 'new') {
      return <InvoiceEditor invoice={null} onBack={handleBack} isNew />
    }
    if (activeView === 'clients') {
      return <ClientsView />
    }
    return <InvoiceList filter={activeView} onViewInvoice={handleViewInvoice} />
  }

  return (
    <>
      {/* Sidebar */}
      <aside className="w-[220px] bg-white border-r border-g100 p-6 flex flex-col gap-0.5 min-h-[calc(100vh-64px)] shrink-0">
        <div className="text-xs font-semibold text-g400 uppercase tracking-widest px-3 pb-1.5 pt-3.5">
          Billing
        </div>
        {SIDEBAR_ITEMS.map((item, i) => {
          if (item.divider) {
            return <div key={i} className="h-px bg-g100 my-3" />
          }
          const isActive = activeView === item.key || (activeView === 'editor' && item.key === 'all')
          return (
            <button
              key={item.key}
              onClick={() => {
                setActiveView(item.key)
                if (item.key !== 'editor') setSelectedInvoice(null)
              }}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition text-left cursor-pointer w-full ${
                isActive
                  ? 'bg-p100 text-p700 font-medium'
                  : 'text-g600 hover:bg-g50 hover:text-p900'
              }`}
            >
              <span className="text-base">{item.icon}</span>
              <span className="flex-1">{item.text}</span>
              {item.badge != null && (
                <span className={`text-[10px] min-w-[20px] h-5 flex items-center justify-center rounded-full font-semibold ${
                  isActive ? 'bg-p600 text-white' : 'bg-g100 text-g600'
                }`}>
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}
      </aside>

      {/* Content */}
      <main className="flex-1 p-10 overflow-auto">
        {renderContent()}
      </main>
    </>
  )
}
