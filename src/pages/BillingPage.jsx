import { useEffect, useState } from 'react'
import { FileStack, FilePen, Send, CheckCircle, AlertTriangle, PlusCircle, Building2 } from 'lucide-react'
import Sidebar from '../components/layout/Sidebar'
import InvoiceList from './billing/InvoiceList'
import InvoiceEditor from './billing/InvoiceEditor'
import ClientsView from './billing/ClientsView'
import { supabase } from '../lib/supabase'

export default function BillingPage() {
  const [activeView, setActiveView] = useState('all')
  const [selectedInvoice, setSelectedInvoice] = useState(null)
  const [counts, setCounts] = useState({ all: 0, draft: 0, sent: 0, paid: 0, overdue: 0 })

  useEffect(() => { loadCounts() }, [activeView])

  async function loadCounts() {
    try {
      const { data } = await supabase.from('invoices').select('status')
      const rows = data || []
      setCounts({
        all: rows.length,
        draft: rows.filter(r => r.status === 'draft').length,
        sent: rows.filter(r => r.status === 'sent').length,
        paid: rows.filter(r => r.status === 'paid').length,
        overdue: rows.filter(r => r.status === 'overdue').length,
      })
    } catch {}
  }

  function handleViewInvoice(inv) {
    setSelectedInvoice(inv)
    setActiveView('editor')
  }

  function handleBack() {
    setSelectedInvoice(null)
    setActiveView('all')
    loadCounts()
  }

  function go(key) {
    setActiveView(key)
    if (key !== 'editor') setSelectedInvoice(null)
  }

  // Treat "editor" as part of "All Invoices" for sidebar highlight
  const effectiveView = activeView === 'editor' ? 'all' : activeView

  const SIDEBAR = [
    { key: 'all',      text: 'All Invoices', icon: <FileStack size={16} />,     badge: counts.all,     onClick: () => go('all'),      active: effectiveView === 'all' },
    { key: 'draft',    text: 'Drafts',       icon: <FilePen size={16} />,       badge: counts.draft,   onClick: () => go('draft'),    active: effectiveView === 'draft' },
    { key: 'sent',     text: 'Sent',         icon: <Send size={16} />,          badge: counts.sent,    onClick: () => go('sent'),     active: effectiveView === 'sent' },
    { key: 'paid',     text: 'Paid',         icon: <CheckCircle size={16} />,   badge: counts.paid,    onClick: () => go('paid'),     active: effectiveView === 'paid' },
    { key: 'overdue',  text: 'Overdue',      icon: <AlertTriangle size={16} />, badge: counts.overdue, onClick: () => go('overdue'),  active: effectiveView === 'overdue' },
    { divider: true },
    { key: 'new',      text: 'New Invoice',  icon: <PlusCircle size={16} />,                            onClick: () => go('new'),      active: effectiveView === 'new' },
    { key: 'clients',  text: 'Clients',      icon: <Building2 size={16} />,                             onClick: () => go('clients'),  active: effectiveView === 'clients' },
  ]

  function renderContent() {
    if (activeView === 'editor') return <InvoiceEditor invoice={selectedInvoice} onBack={handleBack} />
    if (activeView === 'new') return <InvoiceEditor invoice={null} onBack={handleBack} isNew />
    if (activeView === 'clients') return <ClientsView />
    return <InvoiceList filter={activeView} onViewInvoice={handleViewInvoice} />
  }

  return (
    <>
      <Sidebar label="Billing" items={SIDEBAR} />
      <main className="flex-1 p-10 overflow-auto">
        {renderContent()}
      </main>
    </>
  )
}
