import { useState } from 'react'

const EMPLOYEES = [
  { name: 'Hamza Nasreddine', role: 'CEO', dept: 'Executive', gross: 8500, tax: 1275, ss: 595, health: 170, status: 'paid' },
  { name: 'Ahmad Khatib', role: 'CTO', dept: 'Technology', gross: 7500, tax: 1125, ss: 525, health: 150, status: 'paid' },
  { name: 'Sara Mansour', role: 'COO', dept: 'Executive', gross: 7000, tax: 1050, ss: 490, health: 140, status: 'paid' },
  { name: 'Lina Haddad', role: 'CFO', dept: 'Finance', gross: 6800, tax: 1020, ss: 476, health: 136, status: 'paid' },
  { name: 'Omar Tariq', role: 'Lead Engineer', dept: 'Technology', gross: 5500, tax: 825, ss: 385, health: 110, status: 'paid' },
  { name: 'Nadia Saleh', role: 'Legal Counsel', dept: 'Legal', gross: 5200, tax: 780, ss: 364, health: 104, status: 'paid' },
  { name: 'Rami Jaber', role: 'Senior Developer', dept: 'Technology', gross: 4800, tax: 720, ss: 336, health: 96, status: 'paid' },
  { name: 'Layla Farouk', role: 'Sales Manager', dept: 'Sales', gross: 4500, tax: 675, ss: 315, health: 90, status: 'paid' },
  { name: 'Khalid Nasser', role: 'Full Stack Dev', dept: 'Technology', gross: 4200, tax: 630, ss: 294, health: 84, status: 'pending' },
  { name: 'Dina Awad', role: 'HR Manager', dept: 'Executive', gross: 3800, tax: 570, ss: 266, health: 76, status: 'paid' },
  { name: 'Tariq Barakat', role: 'Sales Executive', dept: 'Sales', gross: 3200, tax: 480, ss: 224, health: 64, status: 'paid' },
  { name: 'Hana Qadir', role: 'Accountant', dept: 'Finance', gross: 3000, tax: 450, ss: 210, health: 60, status: 'pending' },
  { name: 'Fadi Rizk', role: 'Junior Developer', dept: 'Technology', gross: 2500, tax: 375, ss: 175, health: 50, status: 'paid' },
  { name: 'Yasmeen Issa', role: 'Marketing Exec', dept: 'Sales', gross: 2200, tax: 330, ss: 154, health: 44, status: 'paid' },
  { name: 'Bilal Khoury', role: 'Office Assistant', dept: 'Executive', gross: 1200, tax: 0, ss: 84, health: 24, status: 'paid' },
]

function fmt(n) {
  return `JOD ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function fmtShort(n) {
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const DEPT_COLORS = {
  Executive: 'bg-p100 text-p700',
  Technology: 'bg-blue-50 text-blue-700',
  Legal: 'bg-amber-50 text-amber-800',
  Finance: 'bg-green-50 text-green-700',
  Sales: 'bg-rose-50 text-rose-700',
}

export default function PayrollView() {
  const [search, setSearch] = useState('')

  const filtered = EMPLOYEES.filter(e =>
    !search || e.name.toLowerCase().includes(search.toLowerCase()) || e.dept.toLowerCase().includes(search.toLowerCase())
  )

  const totals = filtered.reduce(
    (acc, e) => {
      const net = e.gross - e.tax - e.ss - e.health
      return {
        gross: acc.gross + e.gross,
        tax: acc.tax + e.tax,
        ss: acc.ss + e.ss,
        health: acc.health + e.health,
        net: acc.net + net,
      }
    },
    { gross: 0, tax: 0, ss: 0, health: 0, net: 0 }
  )

  return (
    <div>
      <div className="flex justify-between items-start mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight">Payroll</h1>
          <p className="text-sm text-g600 mt-1">April 2026 &middot; Monthly payroll cycle</p>
        </div>
        <button className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer">
          Run Payroll
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Headcount', value: EMPLOYEES.length, sub: 'Active employees' },
          { label: 'Gross Payroll', value: fmt(totals.gross), sub: 'Before deductions' },
          { label: 'Total Deductions', value: fmt(totals.tax + totals.ss + totals.health), sub: 'Tax + SS + Health' },
          { label: 'Net Payout', value: fmt(totals.net), sub: 'After deductions' },
        ].map((s, i) => (
          <div key={i} className="bg-white border-[1.5px] border-g100 rounded-2xl p-5">
            <div className="text-xs text-g400 font-medium uppercase tracking-wider mb-2">{s.label}</div>
            <div className="text-2xl font-bold text-p900 tracking-tight">{s.value}</div>
            <div className="text-xs text-g400 mt-1 font-medium">{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="mb-5">
        <input
          className="px-4 py-2 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none w-[280px] focus:border-p500 focus:ring-3 focus:ring-p600/10 placeholder:text-g400"
          placeholder="Search employees..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Table */}
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-g100 bg-g50">
                <th className="text-left px-5 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Employee</th>
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Department</th>
                <th className="text-right px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Gross</th>
                <th className="text-right px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Income Tax</th>
                <th className="text-right px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Social Sec.</th>
                <th className="text-right px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Health Ins.</th>
                <th className="text-right px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Net Pay</th>
                <th className="text-center px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((emp, i) => {
                const net = emp.gross - emp.tax - emp.ss - emp.health
                const initials = emp.name.split(' ').map(w => w[0]).join('').toUpperCase()
                return (
                  <tr key={i} className="border-b border-g100 last:border-0 hover:bg-g50/50 transition">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-p600 text-white flex items-center justify-center text-xs font-semibold shrink-0">
                          {initials}
                        </div>
                        <div>
                          <div className="font-medium text-p900">{emp.name}</div>
                          <div className="text-xs text-g400">{emp.role}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-block text-xs px-2 py-0.5 rounded-full font-medium ${DEPT_COLORS[emp.dept] || 'bg-g100 text-g600'}`}>
                        {emp.dept}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium text-p900">{fmtShort(emp.gross)}</td>
                    <td className="px-4 py-3.5 text-right text-g600">{fmtShort(emp.tax)}</td>
                    <td className="px-4 py-3.5 text-right text-g600">{fmtShort(emp.ss)}</td>
                    <td className="px-4 py-3.5 text-right text-g600">{fmtShort(emp.health)}</td>
                    <td className="px-4 py-3.5 text-right font-semibold text-p900">{fmtShort(net)}</td>
                    <td className="px-4 py-3.5 text-center">
                      <span className={`inline-block text-xs px-2.5 py-1 rounded-full font-medium ${
                        emp.status === 'paid'
                          ? 'text-green-700 bg-green-50'
                          : 'text-amber-700 bg-amber-50'
                      }`}>
                        {emp.status === 'paid' ? 'Paid' : 'Pending'}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
            {/* Totals Row */}
            <tfoot>
              <tr className="bg-p50 border-t-2 border-p200">
                <td className="px-5 py-4 font-bold text-p900" colSpan={2}>Totals ({filtered.length} employees)</td>
                <td className="px-4 py-4 text-right font-bold text-p900">{fmtShort(totals.gross)}</td>
                <td className="px-4 py-4 text-right font-bold text-g600">{fmtShort(totals.tax)}</td>
                <td className="px-4 py-4 text-right font-bold text-g600">{fmtShort(totals.ss)}</td>
                <td className="px-4 py-4 text-right font-bold text-g600">{fmtShort(totals.health)}</td>
                <td className="px-4 py-4 text-right font-bold text-p700">{fmtShort(totals.net)}</td>
                <td className="px-4 py-4" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  )
}
