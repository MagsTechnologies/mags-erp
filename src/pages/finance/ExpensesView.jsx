import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'
import { Plus, Receipt, X } from 'lucide-react'

const CATEGORIES = ['travel', 'meals', 'supplies', 'software', 'rent', 'utilities', 'marketing', 'other']

const STATUS_STYLES = {
  pending:    'bg-amber-50 text-amber-700',
  approved:   'bg-green-50 text-green-700',
  rejected:   'bg-red-50 text-red-700',
  reimbursed: 'bg-blue-50 text-blue-700',
}

function fmt(n, currency = 'JOD') {
  return `${currency} ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function today() { return new Date().toISOString().slice(0, 10) }

export default function ExpensesView() {
  const [expenses, setExpenses] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ description: '', category: 'other', amount: '', expense_date: today() })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const profile = useAuthStore(s => s.profile)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('expenses')
        .select('*, employees(first_name, last_name)')
        .order('expense_date', { ascending: false })
      if (error) throw error
      setExpenses(data || [])
    } catch (err) {
      console.error('load expenses', err)
      setExpenses([])
    } finally {
      setLoading(false)
    }
  }

  async function submit() {
    setError('')
    if (!form.description.trim() || !form.amount) { setError('Description and amount required'); return }
    if (!profile?.id) { setError('Not logged in'); return }
    setSaving(true)
    try {
      const { error } = await supabase.from('expenses').insert({
        employee_id: profile.id,
        category: form.category,
        description: form.description.trim(),
        amount: Number(form.amount),
        expense_date: form.expense_date,
        status: 'pending',
      })
      if (error) throw error
      setShowAdd(false)
      setForm({ description: '', category: 'other', amount: '', expense_date: today() })
      load()
    } catch (err) {
      setError(err.message || 'Failed to submit expense')
    } finally {
      setSaving(false)
    }
  }

  async function approve(id, status) {
    try {
      await supabase.from('expenses').update({
        status,
        approved_by: profile?.id,
        approved_at: new Date().toISOString(),
      }).eq('id', id)
      load()
    } catch (err) { console.error(err) }
  }

  const pending = expenses.filter(e => e.status === 'pending').reduce((s, e) => s + Number(e.amount), 0)
  const approved = expenses.filter(e => e.status === 'approved' || e.status === 'reimbursed').reduce((s, e) => s + Number(e.amount), 0)
  const byCategory = {}
  expenses.forEach(e => {
    byCategory[e.category] = (byCategory[e.category] || 0) + Number(e.amount)
  })
  const total = expenses.reduce((s, e) => s + Number(e.amount), 0)

  return (
    <div>
      <div className="flex justify-between items-start mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight">Overhead & Expenses</h1>
          <p className="text-sm text-g600 mt-1">{expenses.length} expense{expenses.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={() => { setForm({ description: '', category: 'other', amount: '', expense_date: today() }); setShowAdd(true) }} className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5">
          <Plus size={14} /> Submit Expense
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { label: 'Total', value: fmt(total) },
          { label: 'Approved', value: fmt(approved), color: 'text-green-700' },
          { label: 'Pending', value: fmt(pending), color: 'text-amber-700' },
        ].map((s, i) => (
          <div key={i} className="bg-white border-[1.5px] border-g100 rounded-2xl p-5">
            <div className="text-xs text-g400 font-medium uppercase tracking-wider mb-2">{s.label}</div>
            <div className={`text-2xl font-bold tracking-tight ${s.color || 'text-p900'}`}>{s.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-[1fr_280px] gap-6">
        <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-g100 bg-g50">
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Date</th>
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Description</th>
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Category</th>
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">By</th>
                <th className="text-right px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Amount</th>
                <th className="text-center px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map(e => (
                <tr key={e.id} className="border-b border-g100 last:border-0 hover:bg-g50/50 transition">
                  <td className="px-4 py-3.5 text-g600 text-xs">{e.expense_date}</td>
                  <td className="px-4 py-3.5 font-medium text-p900">{e.description}</td>
                  <td className="px-4 py-3.5 text-g600 capitalize">{e.category}</td>
                  <td className="px-4 py-3.5 text-g600 text-xs">{e.employees ? `${e.employees.first_name} ${e.employees.last_name}` : '—'}</td>
                  <td className="px-4 py-3.5 text-right font-semibold text-p900">{fmt(e.amount, e.currency)}</td>
                  <td className="px-4 py-3.5 text-center">
                    <span className={`inline-block text-xs px-2.5 py-1 rounded-full font-medium ${STATUS_STYLES[e.status]}`}>
                      {e.status}
                    </span>
                    {e.status === 'pending' && (
                      <div className="mt-1 flex justify-center gap-1">
                        <button onClick={() => approve(e.id, 'approved')} className="text-[10px] text-green-700 hover:underline cursor-pointer">Approve</button>
                        <span className="text-g300">·</span>
                        <button onClick={() => approve(e.id, 'rejected')} className="text-[10px] text-red-700 hover:underline cursor-pointer">Reject</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && expenses.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-16 text-center">
                  <Receipt size={36} className="text-g200 mx-auto mb-2" />
                  <div className="text-sm font-medium text-p900">No expenses yet</div>
                  <div className="text-xs text-g400">Submit your first expense with the button above.</div>
                </td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6 h-fit">
          <div className="text-sm font-semibold text-p900 mb-4">By Category</div>
          <div className="flex flex-col gap-3">
            {Object.entries(byCategory).map(([cat, amt]) => {
              const pct = total > 0 ? Math.round((amt / total) * 100) : 0
              return (
                <div key={cat}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-p900 capitalize">{cat}</span>
                    <span className="text-g600">{fmt(amt)}</span>
                  </div>
                  <div className="h-1.5 bg-g100 rounded-full overflow-hidden">
                    <div className="h-full bg-p500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
            {Object.keys(byCategory).length === 0 && (
              <div className="text-xs text-g400">No data yet</div>
            )}
          </div>
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 bg-p900/40 z-50 flex items-center justify-center p-4" onClick={() => setShowAdd(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-p900">Submit Expense</h2>
              <button onClick={() => setShowAdd(false)} className="text-g400 hover:text-p900 cursor-pointer"><X size={20} /></button>
            </div>
            {error && <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{error}</div>}
            <div className="flex flex-col gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-g400 uppercase tracking-wider mb-1.5">Description</label>
                <input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 text-p900" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-g400 uppercase tracking-wider mb-1.5">Category</label>
                  <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 text-p900 bg-white capitalize">
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-g400 uppercase tracking-wider mb-1.5">Amount (JOD)</label>
                  <input type="number" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 text-p900" />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-g400 uppercase tracking-wider mb-1.5">Date</label>
                <input type="date" value={form.expense_date} onChange={e => setForm(f => ({ ...f, expense_date: e.target.value }))} className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 text-p900" />
              </div>
            </div>
            <div className="flex gap-2.5 justify-end mt-5">
              <button onClick={() => setShowAdd(false)} className="px-5 py-2.5 border-[1.5px] border-g200 bg-white rounded-lg text-sm text-g600 cursor-pointer hover:border-p300">Cancel</button>
              <button onClick={submit} disabled={saving} className="px-5 py-2.5 bg-p600 text-white rounded-lg text-sm font-medium cursor-pointer hover:bg-p700 disabled:opacity-50">{saving ? 'Submitting...' : 'Submit'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
