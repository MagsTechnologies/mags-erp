import { useState } from 'react'

const CATEGORIES = [
  { name: 'Office Rent', amount: 4500, pct: 35 },
  { name: 'Utilities', amount: 1200, pct: 9 },
  { name: 'Software Licenses', amount: 1850, pct: 14 },
  { name: 'Internet & Telecom', amount: 680, pct: 5 },
  { name: 'Office Supplies', amount: 420, pct: 3 },
  { name: 'Travel & Transport', amount: 1100, pct: 9 },
  { name: 'Insurance', amount: 950, pct: 7 },
  { name: 'Maintenance', amount: 550, pct: 4 },
  { name: 'Marketing', amount: 1800, pct: 14 },
]

const EXPENSES = [
  { id: 'EXP-001', date: '2026-04-02', desc: 'Office rent - April', category: 'Office Rent', amount: 4500, approvedBy: 'Lina Haddad', status: 'approved' },
  { id: 'EXP-002', date: '2026-04-03', desc: 'AWS hosting - April', category: 'Software Licenses', amount: 780, approvedBy: 'Ahmad Khatib', status: 'approved' },
  { id: 'EXP-003', date: '2026-04-05', desc: 'Electric bill - March', category: 'Utilities', amount: 650, approvedBy: 'Sara Mansour', status: 'approved' },
  { id: 'EXP-004', date: '2026-04-05', desc: 'Water bill - March', category: 'Utilities', amount: 180, approvedBy: 'Sara Mansour', status: 'approved' },
  { id: 'EXP-005', date: '2026-04-07', desc: 'Figma team subscription', category: 'Software Licenses', amount: 420, approvedBy: 'Ahmad Khatib', status: 'approved' },
  { id: 'EXP-006', date: '2026-04-08', desc: 'Internet - Orange Jordan', category: 'Internet & Telecom', amount: 380, approvedBy: 'Sara Mansour', status: 'approved' },
  { id: 'EXP-007', date: '2026-04-10', desc: 'Office supplies - stationery', category: 'Office Supplies', amount: 120, approvedBy: 'Dina Awad', status: 'approved' },
  { id: 'EXP-008', date: '2026-04-11', desc: 'Google Ads - April campaign', category: 'Marketing', amount: 1800, approvedBy: 'Layla Farouk', status: 'pending' },
  { id: 'EXP-009', date: '2026-04-12', desc: 'Taxi reimbursement - client meeting', category: 'Travel & Transport', amount: 45, approvedBy: 'Tariq Barakat', status: 'approved' },
  { id: 'EXP-010', date: '2026-04-14', desc: 'Building insurance premium', category: 'Insurance', amount: 950, approvedBy: 'Lina Haddad', status: 'pending' },
  { id: 'EXP-011', date: '2026-04-15', desc: 'Slack annual license', category: 'Software Licenses', amount: 650, approvedBy: 'Ahmad Khatib', status: 'approved' },
  { id: 'EXP-012', date: '2026-04-16', desc: 'AC maintenance service', category: 'Maintenance', amount: 280, approvedBy: 'Sara Mansour', status: 'approved' },
]

function fmt(n) {
  return `JOD ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const STATUS_STYLES = {
  approved: 'bg-green-50 text-green-700',
  pending: 'bg-amber-50 text-amber-700',
  rejected: 'bg-red-50 text-red-700',
}

export default function ExpensesView() {
  const [catFilter, setCatFilter] = useState('all')

  const filtered = catFilter === 'all'
    ? EXPENSES
    : EXPENSES.filter(e => e.category === catFilter)

  const totalExpenses = EXPENSES.reduce((s, e) => s + e.amount, 0)

  return (
    <div>
      <div className="flex justify-between items-start mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight">Overhead & Expenses</h1>
          <p className="text-sm text-g600 mt-1">April 2026 &middot; All expense transactions</p>
        </div>
        <button className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer">
          + Add Expense
        </button>
      </div>

      <div className="flex gap-6">
        {/* Table */}
        <div className="flex-1">
          {/* Stats row */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            {[
              { label: 'Total Expenses', value: fmt(totalExpenses) },
              { label: 'Approved', value: fmt(EXPENSES.filter(e => e.status === 'approved').reduce((s, e) => s + e.amount, 0)) },
              { label: 'Pending', value: fmt(EXPENSES.filter(e => e.status === 'pending').reduce((s, e) => s + e.amount, 0)) },
            ].map((s, i) => (
              <div key={i} className="bg-white border-[1.5px] border-g100 rounded-2xl p-4">
                <div className="text-xs text-g400 font-medium uppercase tracking-wider mb-1">{s.label}</div>
                <div className="text-xl font-bold text-p900 tracking-tight">{s.value}</div>
              </div>
            ))}
          </div>

          {/* Filter pills */}
          <div className="flex gap-2 mb-5 flex-wrap">
            <button
              onClick={() => setCatFilter('all')}
              className={`px-3 py-1.5 border-[1.5px] rounded-full text-xs cursor-pointer transition ${
                catFilter === 'all'
                  ? 'border-p500 bg-p100 text-p700'
                  : 'border-g200 bg-white text-g600 hover:border-p500'
              }`}
            >
              All
            </button>
            {['Office Rent', 'Utilities', 'Software Licenses', 'Marketing', 'Travel & Transport'].map(cat => (
              <button
                key={cat}
                onClick={() => setCatFilter(cat)}
                className={`px-3 py-1.5 border-[1.5px] rounded-full text-xs cursor-pointer transition ${
                  catFilter === cat
                    ? 'border-p500 bg-p100 text-p700'
                    : 'border-g200 bg-white text-g600 hover:border-p500'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Table */}
          <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-g100 bg-g50">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">ID</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Date</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Description</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Category</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Amount</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Approved By</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(exp => (
                  <tr key={exp.id} className="border-b border-g100 last:border-0 hover:bg-g50/50 transition">
                    <td className="px-5 py-3 font-medium text-p600">{exp.id}</td>
                    <td className="px-4 py-3 text-g600">{exp.date}</td>
                    <td className="px-4 py-3 text-p900">{exp.desc}</td>
                    <td className="px-4 py-3 text-g600 text-xs">{exp.category}</td>
                    <td className="px-4 py-3 text-right font-medium text-p900">{fmt(exp.amount)}</td>
                    <td className="px-4 py-3 text-g600">{exp.approvedBy}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-block text-xs px-2.5 py-1 rounded-full font-medium ${STATUS_STYLES[exp.status]}`}>
                        {exp.status.charAt(0).toUpperCase() + exp.status.slice(1)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Category Breakdown Sidebar */}
        <div className="w-[280px] shrink-0">
          <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-5 sticky top-24">
            <div className="text-sm font-semibold text-p900 mb-1">By Category</div>
            <p className="text-xs text-g400 mb-5">Monthly allocation</p>

            <div className="flex flex-col gap-4">
              {CATEGORIES.map((cat, i) => (
                <div key={i}>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs text-p900 font-medium">{cat.name}</span>
                    <span className="text-xs text-g600">{fmt(cat.amount)}</span>
                  </div>
                  <div className="h-1.5 bg-g100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-p500" style={{ width: `${cat.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 pt-4 border-t border-g100">
              <div className="flex justify-between">
                <span className="text-sm font-semibold text-p900">Total</span>
                <span className="text-sm font-bold text-p900">{fmt(CATEGORIES.reduce((s, c) => s + c.amount, 0))}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
