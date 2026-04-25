import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function fmt(n, currency = 'JOD') {
  return `${currency} ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export default function PLReportView() {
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
      console.error('P&L load failed', err)
      setRows([])
    } finally {
      setLoading(false)
    }
  }

  const currentMonth = new Date().getMonth() + 1
  const shown = rows.slice(0, year === new Date().getFullYear() ? currentMonth : 12)

  const totalRevenue = shown.reduce((s, r) => s + Number(r.revenue), 0)
  const totalPayroll = shown.reduce((s, r) => s + Number(r.payroll), 0)
  const totalExpenses = shown.reduce((s, r) => s + Number(r.expenses), 0)
  const totalCosts = totalPayroll + totalExpenses
  const totalNet = totalRevenue - totalCosts

  return (
    <div>
      <div className="flex justify-between items-start mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight">P&L Report</h1>
          <p className="text-sm text-g600 mt-1">{year} &middot; {shown.length} month{shown.length !== 1 ? 's' : ''}</p>
        </div>
        <select value={year} onChange={e => setYear(Number(e.target.value))} className="px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 bg-white cursor-pointer">
          {[0, 1, 2].map(delta => {
            const y = new Date().getFullYear() - delta
            return <option key={y} value={y}>{y}</option>
          })}
        </select>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Revenue', value: fmt(totalRevenue) },
          { label: 'Payroll', value: fmt(totalPayroll) },
          { label: 'Expenses', value: fmt(totalExpenses) },
          { label: 'Net', value: fmt(totalNet), color: totalNet >= 0 ? 'text-green-700' : 'text-red-700' },
        ].map((s, i) => (
          <div key={i} className="bg-white border-[1.5px] border-g100 rounded-2xl p-5">
            <div className="text-xs text-g400 font-medium uppercase tracking-wider mb-2">{s.label}</div>
            <div className={`text-2xl font-bold tracking-tight ${s.color || 'text-p900'}`}>{s.value}</div>
          </div>
        ))}
      </div>

      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-g400">Loading...</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-g100 bg-g50">
                <th className="text-left px-5 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Line Item</th>
                {shown.map(r => (
                  <th key={r.month} className="text-right px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">{MONTH_NAMES[r.month - 1]}</th>
                ))}
                <th className="text-right px-4 py-3.5 text-xs font-semibold text-p600 uppercase tracking-wider">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-green-50/30">
                <td className="px-5 py-3 font-semibold text-p900">Revenue</td>
                {shown.map(r => <td key={r.month} className="px-4 py-3 text-right text-p900">{fmt(r.revenue)}</td>)}
                <td className="px-4 py-3 text-right font-bold text-green-700">{fmt(totalRevenue)}</td>
              </tr>
              <tr>
                <td className="px-5 py-3 font-semibold text-p900">Payroll</td>
                {shown.map(r => <td key={r.month} className="px-4 py-3 text-right text-g600">{fmt(r.payroll)}</td>)}
                <td className="px-4 py-3 text-right font-bold text-g700">{fmt(totalPayroll)}</td>
              </tr>
              <tr>
                <td className="px-5 py-3 font-semibold text-p900">Other Expenses</td>
                {shown.map(r => <td key={r.month} className="px-4 py-3 text-right text-g600">{fmt(r.expenses)}</td>)}
                <td className="px-4 py-3 text-right font-bold text-g700">{fmt(totalExpenses)}</td>
              </tr>
              <tr className="border-t-2 border-p200 bg-p50/50">
                <td className="px-5 py-4 font-bold text-p900">Net</td>
                {shown.map(r => {
                  const net = Number(r.revenue) - Number(r.payroll) - Number(r.expenses)
                  return <td key={r.month} className={`px-4 py-4 text-right font-semibold ${net >= 0 ? 'text-green-700' : 'text-red-700'}`}>{fmt(net)}</td>
                })}
                <td className={`px-4 py-4 text-right font-bold ${totalNet >= 0 ? 'text-green-700' : 'text-red-700'}`}>{fmt(totalNet)}</td>
              </tr>
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
