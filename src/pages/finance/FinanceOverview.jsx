const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr']
const REVENUE = [18500, 22000, 15800, 34688]
const COSTS = [14200, 17600, 13100, 24788]

const PAYROLL_TOTAL = 67900
const OVERHEAD_TOTAL = 8200
const COMMISSIONS_TOTAL = 4688
const NET_PROFIT = 34688 - 24788

const COST_BREAKDOWN = [
  { label: 'Payroll', amount: PAYROLL_TOTAL, pct: 72, color: 'bg-p600' },
  { label: 'Overhead & Rent', amount: OVERHEAD_TOTAL, pct: 18, color: 'bg-p400' },
  { label: 'Commissions', amount: COMMISSIONS_TOTAL, pct: 7, color: 'bg-p300' },
  { label: 'Software & Tools', amount: 1850, pct: 3, color: 'bg-p100' },
]

function fmt(n) {
  return `JOD ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export default function FinanceOverview() {
  const maxBar = Math.max(...REVENUE, ...COSTS)

  return (
    <div className="max-w-[1100px]">
      <div className="mb-7">
        <h1 className="text-2xl font-semibold text-p900 tracking-tight">Financial Overview</h1>
        <p className="text-sm text-g600 mt-1">April 2026 &middot; MAGS Group</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-5 gap-4 mb-8">
        {[
          { label: 'Apr Revenue', value: fmt(34688), sub: '+18% vs Mar', positive: true },
          { label: 'Payroll', value: fmt(PAYROLL_TOTAL), sub: '15 employees' },
          { label: 'Overhead', value: fmt(OVERHEAD_TOTAL), sub: 'Rent, utilities' },
          { label: 'Commissions', value: fmt(COMMISSIONS_TOTAL), sub: '3 sales reps' },
          { label: 'Net Profit', value: fmt(NET_PROFIT), sub: 'After all costs', positive: true },
        ].map((kpi, i) => (
          <div key={i} className="bg-white border-[1.5px] border-g100 rounded-2xl p-5">
            <div className="text-xs text-g400 font-medium uppercase tracking-wider mb-2">{kpi.label}</div>
            <div className="text-xl font-bold text-p900 tracking-tight">{kpi.value}</div>
            <div className={`text-xs mt-1 font-medium ${kpi.positive ? 'text-green-600' : 'text-g400'}`}>{kpi.sub}</div>
          </div>
        ))}
      </div>

      <div className="flex gap-6">
        {/* Revenue vs Costs Chart */}
        <div className="flex-1 bg-white border-[1.5px] border-g100 rounded-2xl p-6">
          <div className="text-sm font-semibold text-p900 mb-1">Revenue vs Costs</div>
          <p className="text-xs text-g400 mb-6">Monthly comparison (JOD)</p>

          <div className="flex items-end gap-6 h-[200px]">
            {MONTHS.map((month, i) => (
              <div key={month} className="flex-1 flex flex-col items-center gap-1">
                <div className="w-full flex gap-1.5 items-end justify-center" style={{ height: 180 }}>
                  {/* Revenue bar */}
                  <div className="flex flex-col items-center flex-1 max-w-[32px]">
                    <span className="text-[10px] text-g400 mb-1">{(REVENUE[i] / 1000).toFixed(1)}k</span>
                    <div
                      className="w-full bg-p600 rounded-t-md"
                      style={{ height: `${(REVENUE[i] / maxBar) * 160}px` }}
                    />
                  </div>
                  {/* Costs bar */}
                  <div className="flex flex-col items-center flex-1 max-w-[32px]">
                    <span className="text-[10px] text-g400 mb-1">{(COSTS[i] / 1000).toFixed(1)}k</span>
                    <div
                      className="w-full bg-p200 rounded-t-md"
                      style={{ height: `${(COSTS[i] / maxBar) * 160}px`, backgroundColor: 'var(--color-p300)' }}
                    />
                  </div>
                </div>
                <div className="text-xs text-g600 font-medium mt-1">{month}</div>
              </div>
            ))}
          </div>

          <div className="flex gap-5 mt-5 pt-4 border-t border-g100">
            <div className="flex items-center gap-2 text-xs text-g600">
              <span className="w-3 h-3 rounded-sm bg-p600" /> Revenue
            </div>
            <div className="flex items-center gap-2 text-xs text-g600">
              <span className="w-3 h-3 rounded-sm bg-p300" /> Costs
            </div>
          </div>
        </div>

        {/* Cost Breakdown */}
        <div className="w-[320px] bg-white border-[1.5px] border-g100 rounded-2xl p-6">
          <div className="text-sm font-semibold text-p900 mb-1">Cost Breakdown</div>
          <p className="text-xs text-g400 mb-6">April 2026</p>

          <div className="flex flex-col gap-5">
            {COST_BREAKDOWN.map((item, i) => (
              <div key={i}>
                <div className="flex justify-between items-center mb-1.5">
                  <span className="text-sm text-p900 font-medium">{item.label}</span>
                  <span className="text-sm text-g600">{fmt(item.amount)}</span>
                </div>
                <div className="h-2 bg-g100 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${item.color}`} style={{ width: `${item.pct}%` }} />
                </div>
                <div className="text-[10px] text-g400 mt-0.5">{item.pct}% of total costs</div>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-4 border-t border-g100">
            <div className="flex justify-between">
              <span className="text-sm font-semibold text-p900">Total Costs</span>
              <span className="text-sm font-bold text-p900">{fmt(PAYROLL_TOTAL + OVERHEAD_TOTAL + COMMISSIONS_TOTAL + 1850)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
