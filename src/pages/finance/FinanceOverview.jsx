import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function fmt(n, currency = 'JOD') {
  return `${currency} ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export default function FinanceOverview() {
  const [year, setYear] = useState(new Date().getFullYear())
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { load() }, [year])

  async function load() {
    setLoading(true)
    try {
      const { data, error } = await supabase.rpc('get_finance_monthly', { p_year: year })
      if (error) throw error
      setRows(data || [])
    } catch (err) {
      console.error('get_finance_monthly failed', err)
      setRows([])
    } finally {
      setLoading(false)
    }
  }

  const currentMonth = new Date().getMonth() + 1
  const upTo = rows.filter(r => r.month <= currentMonth)
  const revenueYtd = upTo.reduce((s, r) => s + Number(r.revenue), 0)
  const expensesYtd = upTo.reduce((s, r) => s + Number(r.expenses), 0)
  const payrollYtd = upTo.reduce((s, r) => s + Number(r.payroll), 0)
  const netProfit = revenueYtd - expensesYtd - payrollYtd

  const thisMonth = rows.find(r => r.month === currentMonth) || { revenue: 0, expenses: 0, payroll: 0 }
  const lastMonth = rows.find(r => r.month === currentMonth - 1) || { revenue: 0, expenses: 0, payroll: 0 }
  const momRevChange = Number(lastMonth.revenue) > 0
    ? Math.round(((Number(thisMonth.revenue) - Number(lastMonth.revenue)) / Number(lastMonth.revenue)) * 100)
    : null

  const barMax = Math.max(1, ...rows.flatMap(r => [Number(r.revenue), Number(r.expenses) + Number(r.payroll)]))
  const totalCosts = payrollYtd + expensesYtd
  const pct = (n) => totalCosts > 0 ? Math.round((n / totalCosts) * 100) : 0

  const breakdown = [
    { label: 'Payroll', amount: payrollYtd, pct: pct(payrollYtd), color: 'bg-p600' },
    { label: 'Overhead & Expenses', amount: expensesYtd, pct: pct(expensesYtd), color: 'bg-p400' },
  ]

  return (
    <div>
      <div className="mb-7 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight">Financial Overview</h1>
          <p className="text-sm text-g600 mt-1">{year} YTD &middot; MAGS Group</p>
        </div>
        <select value={year} onChange={e => setYear(Number(e.target.value))} className="px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 bg-white cursor-pointer">
          {[0, 1, 2].map(delta => {
            const y = new Date().getFullYear() - delta
            return <option key={y} value={y}>{y}</option>
          })}
        </select>
      </div>

      <div className="grid grid-cols-5 gap-4 mb-8">
        {[
          { label: `${MONTH_NAMES[currentMonth - 1]} Revenue`, value: fmt(thisMonth.revenue), sub: momRevChange != null ? `${momRevChange >= 0 ? '+' : ''}${momRevChange}% vs ${MONTH_NAMES[currentMonth - 2] || 'prev'}` : '—', positive: (momRevChange || 0) >= 0 },
          { label: 'Revenue YTD', value: fmt(revenueYtd), sub: `Jan–${MONTH_NAMES[currentMonth - 1]}` },
          { label: 'Payroll YTD', value: fmt(payrollYtd), sub: '' },
          { label: 'Expenses YTD', value: fmt(expensesYtd), sub: '' },
          { label: 'Net Profit', value: fmt(netProfit), sub: 'After all costs', positive: netProfit >= 0 },
        ].map((kpi, i) => (
          <div key={i} className="bg-white border-[1.5px] border-g100 rounded-2xl p-5">
            <div className="text-xs text-g400 font-medium uppercase tracking-wider mb-2">{kpi.label}</div>
            <div className="text-xl font-bold text-p900 tracking-tight">{kpi.value}</div>
            {kpi.sub && <div className={`text-xs mt-1 font-medium ${kpi.positive ? 'text-green-600' : 'text-g400'}`}>{kpi.sub}</div>}
          </div>
        ))}
      </div>

      <div className="flex gap-6">
        <div className="flex-1 bg-white border-[1.5px] border-g100 rounded-2xl p-6">
          <div className="text-sm font-semibold text-p900 mb-1">Revenue vs Costs</div>
          <p className="text-xs text-g400 mb-6">Monthly comparison (JOD)</p>
          {loading ? (
            <div className="text-sm text-g400 py-10 text-center">Loading...</div>
          ) : rows.length === 0 ? (
            <div className="text-sm text-g400 py-10 text-center">No data for {year}</div>
          ) : (
            <div className="flex items-end gap-3 h-[200px]">
              {rows.slice(0, currentMonth).map(r => {
                const rev = Number(r.revenue)
                const cost = Number(r.expenses) + Number(r.payroll)
                return (
                  <div key={r.month} className="flex-1 flex flex-col items-center gap-1">
                    <div className="w-full flex gap-1.5 items-end justify-center" style={{ height: 180 }}>
                      <div className="flex flex-col items-center flex-1 max-w-[28px]">
                        <span className="text-[10px] text-g400 mb-1">{(rev / 1000).toFixed(1)}k</span>
                        <div className="w-full bg-p600 rounded-t-md" style={{ height: `${(rev / barMax) * 160}px` }} />
                      </div>
                      <div className="flex flex-col items-center flex-1 max-w-[28px]">
                        <span className="text-[10px] text-g400 mb-1">{(cost / 1000).toFixed(1)}k</span>
                        <div className="w-full bg-p300 rounded-t-md" style={{ height: `${(cost / barMax) * 160}px` }} />
                      </div>
                    </div>
                    <div className="text-xs text-g600 font-medium mt-1">{MONTH_NAMES[r.month - 1]}</div>
                  </div>
                )
              })}
            </div>
          )}
          <div className="flex gap-5 mt-5 pt-4 border-t border-g100">
            <div className="flex items-center gap-2 text-xs text-g600"><span className="w-3 h-3 rounded-sm bg-p600" /> Revenue</div>
            <div className="flex items-center gap-2 text-xs text-g600"><span className="w-3 h-3 rounded-sm bg-p300" /> Costs</div>
          </div>
        </div>

        <div className="w-[320px] bg-white border-[1.5px] border-g100 rounded-2xl p-6">
          <div className="text-sm font-semibold text-p900 mb-1">Cost Breakdown</div>
          <p className="text-xs text-g400 mb-6">{year} YTD</p>
          <div className="flex flex-col gap-5">
            {breakdown.map((item, i) => (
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
              <span className="text-sm font-bold text-p900">{fmt(totalCosts)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
