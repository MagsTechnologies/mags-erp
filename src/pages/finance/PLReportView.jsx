const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr']

const REVENUE_DATA = [
  { label: 'Consulting Revenue', values: [12000, 14500, 10200, 22000] },
  { label: 'Software Development', values: [4500, 5200, 3800, 8500] },
  { label: 'Retainer Fees', values: [2000, 2300, 1800, 4188] },
]

const EXPENSE_DATA = [
  { label: 'Salaries & Wages', values: [9200, 9200, 9200, 9900] },
  { label: 'Employee Benefits', values: [1800, 1800, 1800, 1900] },
  { label: 'Office Rent', values: [4500, 4500, 4500, 4500] },
  { label: 'Utilities', values: [950, 1100, 980, 1200] },
  { label: 'Software & Tools', values: [1400, 1500, 1350, 1850] },
  { label: 'Marketing & Ads', values: [800, 1200, 600, 1800] },
  { label: 'Travel & Transport', values: [450, 700, 380, 1100] },
  { label: 'Insurance', values: [900, 900, 900, 950] },
  { label: 'Miscellaneous', values: [200, 300, 150, 350] },
]

function fmt(n) {
  return `JOD ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function fmtShort(n) {
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export default function PLReportView() {
  const totalRevByMonth = MONTHS.map((_, mi) =>
    REVENUE_DATA.reduce((s, r) => s + r.values[mi], 0)
  )
  const totalExpByMonth = MONTHS.map((_, mi) =>
    EXPENSE_DATA.reduce((s, r) => s + r.values[mi], 0)
  )
  const netByMonth = MONTHS.map((_, mi) => totalRevByMonth[mi] - totalExpByMonth[mi])

  const totalRevenue = totalRevByMonth.reduce((s, v) => s + v, 0)
  const totalExpenses = totalExpByMonth.reduce((s, v) => s + v, 0)
  const totalNet = totalRevenue - totalExpenses

  return (
    <div>
      <div className="flex justify-between items-start mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight">Profit & Loss Report</h1>
          <p className="text-sm text-g600 mt-1">Q1-Q2 2026 &middot; MAGS Group</p>
        </div>
        <div className="flex gap-2">
          <button className="px-4 py-2 border-[1.5px] border-g200 rounded-xl text-sm font-medium text-g600 bg-white hover:border-p500 hover:text-p600 transition cursor-pointer">
            Export PDF
          </button>
          <button className="px-4 py-2 border-[1.5px] border-g200 rounded-xl text-sm font-medium text-g600 bg-white hover:border-p500 hover:text-p600 transition cursor-pointer">
            Export CSV
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Revenue', value: fmt(totalRevenue), positive: true },
          { label: 'Total Expenses', value: fmt(totalExpenses) },
          { label: 'Net Profit', value: fmt(totalNet), positive: totalNet > 0 },
          { label: 'Profit Margin', value: `${((totalNet / totalRevenue) * 100).toFixed(1)}%`, positive: totalNet > 0 },
        ].map((s, i) => (
          <div key={i} className="bg-white border-[1.5px] border-g100 rounded-2xl p-5">
            <div className="text-xs text-g400 font-medium uppercase tracking-wider mb-2">{s.label}</div>
            <div className={`text-2xl font-bold tracking-tight ${s.positive ? 'text-green-700' : 'text-p900'}`}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* P&L Table */}
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-g100 bg-g50">
              <th className="text-left px-5 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider w-[300px]">Account</th>
              {MONTHS.map(m => (
                <th key={m} className="text-right px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">{m} 2026</th>
              ))}
              <th className="text-right px-5 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">YTD Total</th>
            </tr>
          </thead>
          <tbody>
            {/* Revenue Section */}
            <tr className="bg-green-50/50">
              <td className="px-5 py-3 font-bold text-green-800 text-xs uppercase tracking-wider" colSpan={MONTHS.length + 2}>Revenue</td>
            </tr>
            {REVENUE_DATA.map((row, i) => {
              const rowTotal = row.values.reduce((s, v) => s + v, 0)
              return (
                <tr key={`rev-${i}`} className="border-b border-g100 hover:bg-g50/50 transition">
                  <td className="px-5 py-3 text-p900 pl-8">{row.label}</td>
                  {row.values.map((v, vi) => (
                    <td key={vi} className="px-4 py-3 text-right text-p900">{fmtShort(v)}</td>
                  ))}
                  <td className="px-5 py-3 text-right font-semibold text-p900">{fmtShort(rowTotal)}</td>
                </tr>
              )
            })}
            <tr className="border-b-2 border-green-200 bg-green-50/30">
              <td className="px-5 py-3 font-bold text-green-800">Total Revenue</td>
              {totalRevByMonth.map((v, i) => (
                <td key={i} className="px-4 py-3 text-right font-bold text-green-800">{fmtShort(v)}</td>
              ))}
              <td className="px-5 py-3 text-right font-bold text-green-800">{fmtShort(totalRevenue)}</td>
            </tr>

            {/* Spacer */}
            <tr><td colSpan={MONTHS.length + 2} className="h-2" /></tr>

            {/* Expenses Section */}
            <tr className="bg-red-50/50">
              <td className="px-5 py-3 font-bold text-red-800 text-xs uppercase tracking-wider" colSpan={MONTHS.length + 2}>Expenses</td>
            </tr>
            {EXPENSE_DATA.map((row, i) => {
              const rowTotal = row.values.reduce((s, v) => s + v, 0)
              return (
                <tr key={`exp-${i}`} className="border-b border-g100 hover:bg-g50/50 transition">
                  <td className="px-5 py-3 text-p900 pl-8">{row.label}</td>
                  {row.values.map((v, vi) => (
                    <td key={vi} className="px-4 py-3 text-right text-g600">{fmtShort(v)}</td>
                  ))}
                  <td className="px-5 py-3 text-right font-semibold text-g600">{fmtShort(rowTotal)}</td>
                </tr>
              )
            })}
            <tr className="border-b-2 border-red-200 bg-red-50/30">
              <td className="px-5 py-3 font-bold text-red-800">Total Expenses</td>
              {totalExpByMonth.map((v, i) => (
                <td key={i} className="px-4 py-3 text-right font-bold text-red-800">{fmtShort(v)}</td>
              ))}
              <td className="px-5 py-3 text-right font-bold text-red-800">{fmtShort(totalExpenses)}</td>
            </tr>

            {/* Spacer */}
            <tr><td colSpan={MONTHS.length + 2} className="h-2" /></tr>
          </tbody>

          {/* Net Profit */}
          <tfoot>
            <tr className="bg-p50 border-t-2 border-p300">
              <td className="px-5 py-4 font-bold text-p900 text-base">Net Profit / (Loss)</td>
              {netByMonth.map((v, i) => (
                <td key={i} className={`px-4 py-4 text-right font-bold text-base ${v >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                  {v >= 0 ? '' : '('}{fmtShort(Math.abs(v))}{v >= 0 ? '' : ')'}
                </td>
              ))}
              <td className={`px-5 py-4 text-right font-bold text-base ${totalNet >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                {totalNet >= 0 ? '' : '('}{fmtShort(Math.abs(totalNet))}{totalNet >= 0 ? '' : ')'}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
