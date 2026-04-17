const INVOICES = [
  {
    id: 'INV-2026-001', client: 'BCG', clientFull: 'Boston Consulting Group',
    date: '2026-03-15', due: '2026-04-15', amount: 12500, status: 'paid',
    paidDate: '2026-04-10',
  },
  {
    id: 'INV-2026-002', client: 'ZLEND', clientFull: 'ZLEND Fintech',
    date: '2026-04-01', due: '2026-05-01', amount: 8200, status: 'sent',
  },
  {
    id: 'INV-2026-003', client: 'Aramex', clientFull: 'Aramex International',
    date: '2026-03-01', due: '2026-03-31', amount: 18500, status: 'overdue',
  },
  {
    id: 'INV-2026-004', client: 'Arab Bank', clientFull: 'Arab Bank PLC',
    date: '2026-04-14', due: '2026-05-14', amount: 5600, status: 'draft',
  },
  {
    id: 'INV-2026-005', client: 'Umniah', clientFull: 'Umniah Mobile',
    date: '2026-04-10', due: '2026-05-10', amount: 6400, status: 'sent',
  },
  {
    id: 'INV-2026-006', client: 'Jordan Telecom', clientFull: 'Jordan Telecom Group',
    date: '2026-04-12', due: '2026-05-12', amount: 9800, status: 'draft',
  },
]

const STATUS_STYLES = {
  draft: { bg: '#F3F4F6', text: '#6B7280', label: 'Draft' },
  sent: { bg: '#EFF6FF', text: '#2563EB', label: 'Sent' },
  paid: { bg: '#F0FDF4', text: '#16A34A', label: 'Paid' },
  overdue: { bg: '#FEF2F2', text: '#DC2626', label: 'Overdue' },
}

function fmt(n) {
  return `JOD ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export default function InvoiceList({ filter = 'all', onViewInvoice }) {
  const filtered = filter === 'all' ? INVOICES : INVOICES.filter(inv => inv.status === filter)

  const totalInvoiced = INVOICES.reduce((s, i) => s + i.amount, 0)
  const totalPaid = INVOICES.filter(i => i.status === 'paid').reduce((s, i) => s + i.amount, 0)
  const totalOutstanding = INVOICES.filter(i => i.status === 'sent').reduce((s, i) => s + i.amount, 0)
  const totalOverdue = INVOICES.filter(i => i.status === 'overdue').reduce((s, i) => s + i.amount, 0)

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

      {/* Stats Row */}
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

      {/* Table */}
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
              const style = STATUS_STYLES[inv.status]
              return (
                <tr key={inv.id} className="border-b border-g100 last:border-0 hover:bg-g50/50 transition">
                  <td className="px-5 py-3.5 font-semibold text-p600">{inv.id}</td>
                  <td className="px-4 py-3.5">
                    <div className="font-medium text-p900">{inv.client}</div>
                    <div className="text-xs text-g400">{inv.clientFull}</div>
                  </td>
                  <td className="px-4 py-3.5 text-g600">{inv.date}</td>
                  <td className="px-4 py-3.5 text-g600">{inv.due}</td>
                  <td className="px-4 py-3.5 text-right font-semibold text-p900">{fmt(inv.amount)}</td>
                  <td className="px-4 py-3.5 text-center">
                    <span
                      className="inline-block text-xs px-2.5 py-1 rounded-full font-medium"
                      style={{ backgroundColor: style.bg, color: style.text }}
                    >
                      {style.label}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <button
                      onClick={() => onViewInvoice?.(inv)}
                      className="text-xs text-p600 hover:text-p800 font-medium cursor-pointer hover:underline"
                    >
                      View
                    </button>
                  </td>
                </tr>
              )
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-g400">
                  No invoices found for this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
