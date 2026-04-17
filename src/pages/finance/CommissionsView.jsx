import { useState } from 'react'

const COMMISSIONS = [
  { id: 'COM-001', rep: 'Layla Farouk', role: 'Sales Manager', client: 'BCG', deal: 'Strategy Consulting Package', dealValue: 12500, rate: 8, commission: 1000, date: '2026-04-03', status: 'paid' },
  { id: 'COM-002', rep: 'Tariq Barakat', role: 'Sales Executive', client: 'ZLEND', deal: 'Software Integration', dealValue: 8200, rate: 10, commission: 820, date: '2026-04-07', status: 'paid' },
  { id: 'COM-003', rep: 'Layla Farouk', role: 'Sales Manager', client: 'Aramex', deal: 'Logistics Platform MVP', dealValue: 18500, rate: 8, commission: 1480, date: '2026-04-10', status: 'pending' },
  { id: 'COM-004', rep: 'Tariq Barakat', role: 'Sales Executive', client: 'Arab Bank', deal: 'Custom Dashboard', dealValue: 5600, rate: 10, commission: 560, date: '2026-04-12', status: 'pending' },
  { id: 'COM-005', rep: 'Yasmeen Issa', role: 'Marketing Exec', client: 'Umniah', deal: 'Marketing Analytics Suite', dealValue: 6400, rate: 5, commission: 320, date: '2026-04-14', status: 'pending' },
  { id: 'COM-006', rep: 'Layla Farouk', role: 'Sales Manager', client: 'Jordan Telecom', deal: 'Enterprise Support Plan', dealValue: 9800, rate: 8, commission: 784, date: '2026-04-15', status: 'pending' },
]

function fmt(n) {
  return `JOD ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const STATUS_STYLES = {
  paid: 'bg-green-50 text-green-700',
  pending: 'bg-amber-50 text-amber-700',
}

export default function CommissionsView() {
  const [repFilter, setRepFilter] = useState('all')

  const reps = [...new Set(COMMISSIONS.map(c => c.rep))]

  const filtered = repFilter === 'all'
    ? COMMISSIONS
    : COMMISSIONS.filter(c => c.rep === repFilter)

  const totalDeals = filtered.reduce((s, c) => s + c.dealValue, 0)
  const totalCommissions = filtered.reduce((s, c) => s + c.commission, 0)
  const paidCommissions = filtered.filter(c => c.status === 'paid').reduce((s, c) => s + c.commission, 0)
  const pendingCommissions = filtered.filter(c => c.status === 'pending').reduce((s, c) => s + c.commission, 0)

  // Summary by rep
  const repSummary = reps.map(rep => {
    const repDeals = COMMISSIONS.filter(c => c.rep === rep)
    return {
      name: rep,
      role: repDeals[0].role,
      deals: repDeals.length,
      totalDealValue: repDeals.reduce((s, c) => s + c.dealValue, 0),
      totalCommission: repDeals.reduce((s, c) => s + c.commission, 0),
    }
  }).sort((a, b) => b.totalCommission - a.totalCommission)

  return (
    <div>
      <div className="flex justify-between items-start mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight">Commissions</h1>
          <p className="text-sm text-g600 mt-1">April 2026 &middot; Sales performance & payouts</p>
        </div>
        <button className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer">
          Process Payouts
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Deal Value', value: fmt(totalDeals) },
          { label: 'Total Commissions', value: fmt(totalCommissions) },
          { label: 'Paid Out', value: fmt(paidCommissions), positive: true },
          { label: 'Pending Payout', value: fmt(pendingCommissions) },
        ].map((s, i) => (
          <div key={i} className="bg-white border-[1.5px] border-g100 rounded-2xl p-5">
            <div className="text-xs text-g400 font-medium uppercase tracking-wider mb-2">{s.label}</div>
            <div className="text-2xl font-bold text-p900 tracking-tight">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Rep Summary Cards */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {repSummary.map((rep, i) => (
          <div
            key={i}
            onClick={() => setRepFilter(repFilter === rep.name ? 'all' : rep.name)}
            className={`bg-white border-[1.5px] rounded-2xl p-5 cursor-pointer transition ${
              repFilter === rep.name ? 'border-p500 bg-p50' : 'border-g100 hover:border-p300'
            }`}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-9 h-9 rounded-full bg-p600 text-white flex items-center justify-center text-xs font-semibold">
                {rep.name.split(' ').map(w => w[0]).join('')}
              </div>
              <div>
                <div className="text-sm font-semibold text-p900">{rep.name}</div>
                <div className="text-xs text-g400">{rep.role}</div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <div className="text-xs text-g400">Deals</div>
                <div className="text-sm font-bold text-p900">{rep.deals}</div>
              </div>
              <div>
                <div className="text-xs text-g400">Revenue</div>
                <div className="text-sm font-bold text-p900">{(rep.totalDealValue / 1000).toFixed(1)}k</div>
              </div>
              <div>
                <div className="text-xs text-g400">Earned</div>
                <div className="text-sm font-bold text-p700">{fmt(rep.totalCommission)}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Filter indicator */}
      {repFilter !== 'all' && (
        <div className="mb-4 flex items-center gap-2">
          <span className="text-sm text-g600">Filtered by:</span>
          <span className="text-sm font-medium text-p700 bg-p100 px-3 py-1 rounded-full">{repFilter}</span>
          <button onClick={() => setRepFilter('all')} className="text-xs text-g400 hover:text-p600 cursor-pointer ml-1">Clear</button>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-g100 bg-g50">
              <th className="text-left px-5 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">ID</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Sales Rep</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Client</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Deal</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Deal Value</th>
              <th className="text-center px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Rate</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Commission</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Date</th>
              <th className="text-center px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(c => (
              <tr key={c.id} className="border-b border-g100 last:border-0 hover:bg-g50/50 transition">
                <td className="px-5 py-3 font-medium text-p600">{c.id}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-p600 text-white flex items-center justify-center text-[10px] font-semibold shrink-0">
                      {c.rep.split(' ').map(w => w[0]).join('')}
                    </div>
                    <span className="text-p900 font-medium">{c.rep}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-p900">{c.client}</td>
                <td className="px-4 py-3 text-g600 text-xs">{c.deal}</td>
                <td className="px-4 py-3 text-right font-medium text-p900">{fmt(c.dealValue)}</td>
                <td className="px-4 py-3 text-center text-g600">{c.rate}%</td>
                <td className="px-4 py-3 text-right font-semibold text-p700">{fmt(c.commission)}</td>
                <td className="px-4 py-3 text-g600">{c.date}</td>
                <td className="px-4 py-3 text-center">
                  <span className={`inline-block text-xs px-2.5 py-1 rounded-full font-medium ${STATUS_STYLES[c.status]}`}>
                    {c.status.charAt(0).toUpperCase() + c.status.slice(1)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-p50 border-t-2 border-p200">
              <td className="px-5 py-4 font-bold text-p900" colSpan={4}>Totals ({filtered.length} deals)</td>
              <td className="px-4 py-4 text-right font-bold text-p900">{fmt(totalDeals)}</td>
              <td className="px-4 py-4" />
              <td className="px-4 py-4 text-right font-bold text-p700">{fmt(totalCommissions)}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
