import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { FileStack } from 'lucide-react'

const STATUS_STYLES = {
  draft: { bg: '#F3F4F6', text: '#6B7280', label: 'Draft' },
  sent: { bg: '#EFF6FF', text: '#2563EB', label: 'Sent' },
  paid: { bg: '#F0FDF4', text: '#16A34A', label: 'Paid' },
  overdue: { bg: '#FEF2F2', text: '#DC2626', label: 'Overdue' },
  partially_paid: { bg: '#FFFBEB', text: '#B45309', label: 'Partial' },
  cancelled: { bg: '#F3F4F6', text: '#9CA3AF', label: 'Cancelled' },
}

function fmt(n, currency = 'JOD') {
  return `${currency} ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export default function InvoiceList({ filter = 'all', onViewInvoice }) {
  const [invoices, setInvoices] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { loadInvoices() }, [])

  async function loadInvoices() {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('invoices')
        .select('*, clients(name, company)')
        .order('issue_date', { ascending: false })
      if (error) throw error
      const rows = (data || []).map(r => ({
        ...r,
        client: r.clients?.name || 'Unknown',
        clientFull: r.clients?.company || r.clients?.name || '',
      }))
      setInvoices(rows)
    } catch {
      setInvoices([])
    } finally {
      setLoading(false)
    }
  }

  const filtered = filter === 'all' ? invoices : invoices.filter(inv => inv.status === filter)

  const totalInvoiced    = invoices.reduce((s, i) => s + Number(i.total || 0), 0)
  const totalPaid        = invoices.filter(i => i.status === 'paid').reduce((s, i) => s + Number(i.total || 0), 0)
  const totalOutstanding = invoices.filter(i => i.status === 'sent').reduce((s, i) => s + Number(i.total || 0), 0)
  const totalOverdue     = invoices.filter(i => i.status === 'overdue').reduce((s, i) => s + Number(i.total || 0), 0)

  return (
    <div>
      <div className="flex justify-between items-start mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight">
            {filter === 'all' ? 'All Invoices' : STATUS_STYLES[filter]?.label || 'Invoices'}
          </h1>
          <p className="text-sm text-g600 mt-1">
            {filtered.length} invoice{filtered.length !== 1 ? 's' : ''} &middot; MAGS Group
          </p>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Invoiced', value: fmt(totalInvoiced) },
          { label: 'Paid', value: fmt(totalPaid), color: 'text-green-700' },
          { label: 'Outstanding', value: fmt(totalOutstanding), color: 'text-blue-700' },
          { label: 'Overdue', value: fmt(totalOverdue), color: 'text-red-700' },
        ].map((s, i) => (
          <div key={i} className="bg-white border-[1.5px] border-g100 rounded-2xl p-5">
            <div className="text-xs text-g400 font-medium uppercase tracking-wider mb-2">{s.label}</div>
            <div className={`text-2xl font-bold tracking-tight ${s.color || 'text-p900'}`}>{s.value}</div>
          </div>
        ))}
      </div>

      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-g100 bg-g50">
              <th className="text-left px-5 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Invoice #</th>
              <th className="text-left px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Client</th>
              <th className="text-left px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Date</th>
              <th className="text-left px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Due</th>
              <th className="text-right px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Amount</th>
              <th className="text-center px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Status</th>
              <th className="text-center px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(inv => {
              const style = STATUS_STYLES[inv.status] || STATUS_STYLES.draft
              return (
                <tr key={inv.id} className="border-b border-g100 last:border-0 hover:bg-g50/50 transition">
                  <td className="px-5 py-3.5 font-semibold text-p600">{inv.invoice_number || inv.id}</td>
                  <td className="px-4 py-3.5">
                    <div className="font-medium text-p900">{inv.client}</div>
                    <div className="text-xs text-g400">{inv.clientFull}</div>
                  </td>
                  <td className="px-4 py-3.5 text-g600">{inv.issue_date}</td>
                  <td className="px-4 py-3.5 text-g600">{inv.due_date}</td>
                  <td className="px-4 py-3.5 text-right font-semibold text-p900">{fmt(inv.total, inv.currency || 'JOD')}</td>
                  <td className="px-4 py-3.5 text-center">
                    <span className="inline-block text-xs px-2.5 py-1 rounded-full font-medium" style={{ backgroundColor: style.bg, color: style.text }}>
                      {style.label}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <button onClick={() => onViewInvoice?.(inv)} className="text-xs text-p600 hover:text-p800 font-medium cursor-pointer hover:underline">
                      View
                    </button>
                  </td>
                </tr>
              )
            })}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-16 text-center">
                  <FileStack size={36} className="text-g200 mx-auto mb-2" />
                  <div className="text-sm font-medium text-p900 mb-1">No invoices{filter === 'all' ? '' : ` in ${STATUS_STYLES[filter]?.label || filter}`} yet</div>
                  <div className="text-xs text-g400">Use the "New Invoice" sidebar action to create one.</div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
