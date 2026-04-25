import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Plus, ChevronRight, Users as UsersIcon } from 'lucide-react'

function fmt(n, currency = 'JOD') {
  return `${currency} ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
function fmtShort(n) {
  return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function today() { return new Date().toISOString().slice(0, 10) }

const STATUS_STYLES = {
  draft: 'bg-gray-100 text-gray-600',
  processing: 'bg-blue-50 text-blue-700',
  completed: 'bg-green-50 text-green-700',
  failed: 'bg-red-50 text-red-700',
}

export default function PayrollView() {
  const [runs, setRuns] = useState([])
  const [activeRunId, setActiveRunId] = useState(null)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)

  useEffect(() => { loadRuns() }, [])
  useEffect(() => { if (activeRunId) loadItems(activeRunId) }, [activeRunId])

  async function loadRuns() {
    setLoading(true)
    try {
      const { data, error } = await supabase.from('payroll_runs').select('*').order('period_end', { ascending: false })
      if (error) throw error
      setRuns(data || [])
      if ((data || []).length > 0 && !activeRunId) setActiveRunId(data[0].id)
    } catch (err) {
      console.error('loadRuns', err)
      setRuns([])
    } finally {
      setLoading(false)
    }
  }

  async function loadItems(runId) {
    try {
      const { data, error } = await supabase
        .from('payroll_items')
        .select('*, employees(first_name, last_name, job_title, departments(name))')
        .eq('payroll_run_id', runId)
      if (error) throw error
      setItems(data || [])
    } catch {
      setItems([])
    }
  }

  async function createRun() {
    if (creating) return
    setCreating(true)
    try {
      const now = new Date()
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10)
      const { data: run, error } = await supabase.from('payroll_runs').insert({
        period_start: firstDay, period_end: lastDay, run_date: today(), status: 'draft',
      }).select().single()
      if (error) throw error

      const { data: employees } = await supabase.from('employees').select('id, salary').eq('status', 'active')
      if (employees && employees.length > 0) {
        const rows = employees.map(e => {
          const gross = Number(e.salary || 0)
          const tax = gross * 0.15
          const ss = gross * 0.07
          const net = gross - tax - ss
          return {
            payroll_run_id: run.id,
            employee_id: e.id,
            base_salary: gross,
            gross_pay: gross,
            tax_deduction: tax,
            social_security: ss,
            net_pay: net,
          }
        })
        await supabase.from('payroll_items').insert(rows)
        const totalGross = rows.reduce((s, r) => s + r.gross_pay, 0)
        const totalDeduct = rows.reduce((s, r) => s + r.tax_deduction + r.social_security, 0)
        const totalNet = rows.reduce((s, r) => s + r.net_pay, 0)
        await supabase.from('payroll_runs').update({ total_gross: totalGross, total_deductions: totalDeduct, total_net: totalNet }).eq('id', run.id)
      }
      await loadRuns()
      setActiveRunId(run.id)
    } catch (err) {
      console.error('createRun failed', err)
      alert(err.message || 'Failed to create payroll run')
    } finally {
      setCreating(false)
    }
  }

  async function markCompleted(runId) {
    try {
      await supabase.from('payroll_runs').update({ status: 'completed' }).eq('id', runId)
      loadRuns()
    } catch (err) { console.error(err) }
  }

  const activeRun = runs.find(r => r.id === activeRunId)
  const totals = items.reduce((acc, it) => ({
    gross: acc.gross + Number(it.gross_pay),
    tax: acc.tax + Number(it.tax_deduction),
    ss: acc.ss + Number(it.social_security),
    net: acc.net + Number(it.net_pay),
  }), { gross: 0, tax: 0, ss: 0, net: 0 })

  return (
    <div>
      <div className="flex justify-between items-start mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight">Payroll</h1>
          <p className="text-sm text-g600 mt-1">{runs.length} run{runs.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={createRun} disabled={creating} className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
          <Plus size={14} /> {creating ? 'Creating...' : 'Run Payroll'}
        </button>
      </div>

      {!loading && runs.length === 0 && (
        <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-12 text-center">
          <UsersIcon size={40} className="text-g200 mx-auto mb-2" />
          <div className="text-sm font-medium text-p900 mb-1">No payroll runs yet</div>
          <div className="text-xs text-g400 mb-4">Click "Run Payroll" to generate a draft run for the current month using each employee's salary.</div>
        </div>
      )}

      {runs.length > 0 && (
        <div className="grid grid-cols-[260px_1fr] gap-6">
          <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-3 h-fit">
            <div className="text-xs font-semibold text-g400 uppercase tracking-widest px-2 pt-2 pb-2">Runs</div>
            {runs.map(r => (
              <button key={r.id} onClick={() => setActiveRunId(r.id)} className={`w-full text-left px-3 py-2 rounded-lg text-sm transition cursor-pointer flex items-center justify-between ${activeRunId === r.id ? 'bg-p100 text-p700 font-medium' : 'text-g600 hover:bg-g50'}`}>
                <span>{r.period_start} → {r.period_end}</span>
                <ChevronRight size={12} />
              </button>
            ))}
          </div>

          <div>
            {activeRun && (
              <>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <div className="text-sm font-semibold text-p900">{activeRun.period_start} → {activeRun.period_end}</div>
                    <div className="text-xs text-g400">Run on {activeRun.run_date}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`inline-block text-xs px-2.5 py-1 rounded-full font-medium ${STATUS_STYLES[activeRun.status] || STATUS_STYLES.draft}`}>
                      {activeRun.status}
                    </span>
                    {activeRun.status !== 'completed' && (
                      <button onClick={() => markCompleted(activeRun.id)} className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs font-medium hover:bg-green-700 cursor-pointer">Mark completed</button>
                    )}
                  </div>
                </div>

                <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-g100 bg-g50">
                          <th className="text-left px-5 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Employee</th>
                          <th className="text-right px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Gross</th>
                          <th className="text-right px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Tax</th>
                          <th className="text-right px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">SS</th>
                          <th className="text-right px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Net</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map(it => {
                          const emp = it.employees
                          const name = emp ? `${emp.first_name} ${emp.last_name}` : '—'
                          const initials = emp ? ((emp.first_name?.[0] || '') + (emp.last_name?.[0] || '')).toUpperCase() : '??'
                          return (
                            <tr key={it.id} className="border-b border-g100 last:border-0 hover:bg-g50/50 transition">
                              <td className="px-5 py-3.5">
                                <div className="flex items-center gap-3">
                                  <div className="w-8 h-8 rounded-full bg-p600 text-white flex items-center justify-center text-xs font-semibold shrink-0">{initials}</div>
                                  <div>
                                    <div className="font-medium text-p900">{name}</div>
                                    <div className="text-xs text-g400">{emp?.job_title || ''}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3.5 text-right font-medium text-p900">{fmtShort(it.gross_pay)}</td>
                              <td className="px-4 py-3.5 text-right text-g600">{fmtShort(it.tax_deduction)}</td>
                              <td className="px-4 py-3.5 text-right text-g600">{fmtShort(it.social_security)}</td>
                              <td className="px-4 py-3.5 text-right font-semibold text-p900">{fmtShort(it.net_pay)}</td>
                            </tr>
                          )
                        })}
                        {items.length === 0 && (
                          <tr><td colSpan={5} className="px-5 py-8 text-center text-g400">No items in this run</td></tr>
                        )}
                      </tbody>
                      {items.length > 0 && (
                        <tfoot>
                          <tr className="bg-p50 border-t-2 border-p200">
                            <td className="px-5 py-4 font-bold text-p900">Totals ({items.length})</td>
                            <td className="px-4 py-4 text-right font-bold text-p900">{fmtShort(totals.gross)}</td>
                            <td className="px-4 py-4 text-right font-bold text-g600">{fmtShort(totals.tax)}</td>
                            <td className="px-4 py-4 text-right font-bold text-g600">{fmtShort(totals.ss)}</td>
                            <td className="px-4 py-4 text-right font-bold text-p700">{fmtShort(totals.net)}</td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
