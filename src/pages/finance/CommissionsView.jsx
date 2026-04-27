import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Award } from 'lucide-react'

function fmt(n, currency = 'JOD') {
  return `${currency} ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const STATUS_STYLES = {
  paid: 'bg-green-50 text-green-700',
  pending: 'bg-amber-50 text-amber-700',
}

export default function CommissionsView() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [repFilter, setRepFilter] = useState('all')

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('commissions')
        .select('*, employees(first_name, last_name, job_title)')
        .order('created_at', { ascending: false })
      if (error) throw error
      setRows(data || [])
    } catch {
      setRows([])
    } finally {
      setLoading(false)
    }
  }

  const reps = Array.from(new Set(rows.map(c => c.employees ? `${c.employees.first_name} ${c.employees.last_name}` : '—'))).filter(r => r !== '—')
  const filtered = repFilter === 'all' ? rows : rows.filter(c => `${c.employees?.first_name} ${c.employees?.last_name}` === repFilter)

  const totalCommissions = filtered.reduce((s, c) => s + Number(c.amount), 0)
  const paid = filtered.filter(c => c.is_paid).reduce((s, c) => s + Number(c.amount), 0)
  const pending = filtered.filter(c => !c.is_paid).reduce((s, c) => s + Number(c.amount), 0)

  async function markPaid(id) {
    try {
      await supabase.from('commissions').update({ is_paid: true }).eq('id', id)
      load()
    } catch (err) { console.error(err) }
  }

  return (
    <div>
      <div className="flex justify-between items-start mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight">Commissions</h1>
          <p className="text-sm text-g600 mt-1">{rows.length} commission{rows.length !== 1 ? 's' : ''}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Total', value: fmt(totalCommissions) },
          { label: 'Paid', value: fmt(paid), color: 'text-green-700' },
          { label: 'Pending', value: fmt(pending), color: 'text-amber-700' },
        ].map((s, i) => (
          <div key={i} className="bg-white border-[1.5px] border-g100 rounded-2xl p-5">
            <div className="text-xs text-g400 font-medium uppercase tracking-wider mb-2">{s.label}</div>
            <div className={`text-2xl font-bold tracking-tight ${s.color || 'text-p900'}`}>{s.value}</div>
          </div>
        ))}
      </div>

      <div className="flex gap-2 mb-5">
        {['all', ...reps].map(r => (
          <button key={r} onClick={() => setRepFilter(r)} className={`px-3.5 py-1.5 rounded-full text-xs font-medium border-[1.5px] transition cursor-pointer ${repFilter === r ? 'border-p500 bg-p100 text-p700' : 'border-g200 bg-white text-g600'}`}>
            {r === 'all' ? 'All reps' : r}
          </button>
        ))}
      </div>

      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-g100 bg-g50">
              <th className="text-left px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Rep</th>
              <th className="text-left px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Description</th>
              <th className="text-right px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Rate</th>
              <th className="text-right px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Amount</th>
              <th className="text-center px-4 py-3.5 text-xs font-semibold text-g400 uppercase tracking-wider">Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(c => {
              const name = c.employees ? `${c.employees.first_name} ${c.employees.last_name}` : '—'
              return (
                <tr key={c.id} className="border-b border-g100 last:border-0 hover:bg-g50/50 transition">
                  <td className="px-4 py-3.5 font-medium text-p900">{name}<div className="text-xs text-g400">{c.employees?.job_title}</div></td>
                  <td className="px-4 py-3.5 text-g600">{c.description || '—'}</td>
                  <td className="px-4 py-3.5 text-right text-g600">{c.rate ? `${c.rate}%` : '—'}</td>
                  <td className="px-4 py-3.5 text-right font-semibold text-p900">{fmt(c.amount, c.currency)}</td>
                  <td className="px-4 py-3.5 text-center">
                    <span className={`inline-block text-xs px-2.5 py-1 rounded-full font-medium ${c.is_paid ? STATUS_STYLES.paid : STATUS_STYLES.pending}`}>{c.is_paid ? 'Paid' : 'Pending'}</span>
                    {!c.is_paid && <div className="mt-1"><button onClick={() => markPaid(c.id)} className="text-[10px] text-p600 hover:underline cursor-pointer">Mark paid</button></div>}
                  </td>
                </tr>
              )
            })}
            {!loading && filtered.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-16 text-center">
                <Award size={36} className="text-g200 mx-auto mb-2" />
                <div className="text-sm font-medium text-p900">No commissions yet</div>
                <div className="text-xs text-g400">Commissions are added when deals close or manually via SQL.</div>
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
