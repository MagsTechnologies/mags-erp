import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LogOut, Search, CheckCircle2, Clock, AlertTriangle, Award,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { ENTITIES, ENTITY_COLORS, labelFor } from '../../lib/hrConstants'
import { CLEARANCE_STATUSES, clearanceStatusMeta } from '../../lib/clearanceConstants'

const ALL = '__all__'

function fmtDate(d) {
  if (!d) return '—'
  const dt = new Date(d)
  return isNaN(dt) ? d : dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function daysSince(date) {
  if (!date) return null
  return Math.floor((Date.now() - new Date(date).getTime()) / (1000 * 60 * 60 * 24))
}

export default function ClearancesListPage() {
  const navigate = useNavigate()
  const [rows, setRows] = useState([])
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('in_progress')
  const [entity, setEntity] = useState(ALL)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const [{ data: cls, error: e1 }, { data: its }] = await Promise.all([
        supabase.from('clearances').select(`
          id, employee_id, status, initiated_date, last_working_date, completed_date, certificate_url,
          employees:employee_id ( id, first_name, last_name, photo_url, entity, job_title, status )
        `).order('initiated_date', { ascending: false }),
        supabase.from('clearance_items').select('id, clearance_id, status'),
      ])
      if (e1) throw e1
      setRows(cls || [])
      setItems(its || [])
    } catch (e) {
      console.error('clearances load failed', e)
      setRows([])
    } finally {
      setLoading(false)
    }
  }

  // Build per-clearance progress map.
  const progressById = useMemo(() => {
    const m = new Map()
    rows.forEach(r => m.set(r.id, { done: 0, total: 0 }))
    items.forEach(i => {
      const p = m.get(i.clearance_id); if (!p) return
      p.total++
      if (i.status === 'completed' || i.status === 'waived' || i.status === 'not_applicable') p.done++
    })
    return m
  }, [rows, items])

  const tiles = useMemo(() => {
    const total      = rows.length
    const inProgress = rows.filter(r => r.status === 'in_progress').length
    const completed  = rows.filter(r => r.status === 'completed').length
    const overdue    = rows.filter(r => {
      if (r.status !== 'in_progress') return false
      const d = daysSince(r.initiated_date)
      return d != null && d > 14
    }).length
    return { total, inProgress, completed, overdue }
  }, [rows])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter(r => {
      if (status !== ALL && r.status !== status) return false
      if (entity !== ALL && r.employees?.entity !== entity) return false
      if (!q) return true
      const name = `${r.employees?.first_name || ''} ${r.employees?.last_name || ''}`.toLowerCase()
      return name.includes(q)
    })
  }, [rows, search, status, entity])

  return (
    <div className="w-full">
      <div className="flex justify-between items-start mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight flex items-center gap-2">
            <LogOut size={22} className="text-p400" /> Clearance & Offboarding
          </h1>
          <p className="text-sm text-g600 mt-1">
            Auto-initiated when an employee's status changes to resigned or terminated. Track IT, Finance, HR and Compliance handover.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-6">
        <Tile label="Total"        value={tiles.total}      icon={<LogOut size={16} />}        accent="text-p900"      onClick={() => setStatus(ALL)} />
        <Tile label="In progress"  value={tiles.inProgress} icon={<Clock size={16} />}         accent="text-amber-600" onClick={() => setStatus('in_progress')} />
        <Tile label="Completed"    value={tiles.completed}  icon={<CheckCircle2 size={16} />}  accent="text-green-600" onClick={() => setStatus('completed')} />
        <Tile label="Overdue >14d" value={tiles.overdue}    icon={<AlertTriangle size={16} />} accent="text-rose-600"  onClick={() => setStatus('in_progress')} highlight={tiles.overdue > 0} />
      </div>

      <div className="flex flex-wrap gap-2.5 mb-5 items-center">
        <div className="relative">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-g400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search employee…"
            className="pl-9 pr-4 py-2 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none w-[260px] focus:border-p500 focus:ring-3 focus:ring-p600/10 placeholder:text-g400"
          />
        </div>
        <Filter value={status} onChange={setStatus} placeholder="All statuses" options={CLEARANCE_STATUSES} />
        <Filter value={entity} onChange={setEntity} placeholder="All entities" options={ENTITIES} />
        {(status !== 'in_progress' || entity !== ALL || search) && (
          <button onClick={() => { setStatus('in_progress'); setEntity(ALL); setSearch('') }}
            className="text-xs text-p600 hover:text-p700 cursor-pointer ml-1">Clear</button>
        )}
      </div>

      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-g50 border-b border-g100">
            <tr className="text-left text-[11px] uppercase tracking-wider text-g500">
              <th className="px-4 py-3 font-semibold">Employee</th>
              <th className="px-4 py-3 font-semibold">Entity</th>
              <th className="px-4 py-3 font-semibold">Initiated</th>
              <th className="px-4 py-3 font-semibold">Last working</th>
              <th className="px-4 py-3 font-semibold">Progress</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold w-12"></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="px-4 py-12 text-center text-g400">Loading…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-12 text-center text-g400">
                {rows.length === 0 ? 'No clearances yet — auto-initiated on resignation/termination.' : 'No matches.'}
              </td></tr>
            ) : filtered.map(r => {
              const emp = r.employees
              const days = daysSince(r.initiated_date)
              const overdue = r.status === 'in_progress' && days > 14
              const progress = progressById.get(r.id) || { done: 0, total: 0 }
              const pct = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0
              const status = clearanceStatusMeta(r.status)
              return (
                <tr key={r.id}
                  onClick={() => navigate(`/hr/clearances/${r.id}`)}
                  className="border-b border-g100 last:border-0 hover:bg-p50/40 cursor-pointer transition">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {emp?.photo_url
                        ? <img src={emp.photo_url} alt="" className="w-9 h-9 rounded-full object-cover" />
                        : <div className="w-9 h-9 rounded-full bg-p600 text-white flex items-center justify-center text-xs font-semibold">
                            {((emp?.first_name?.[0] || '') + (emp?.last_name?.[0] || '')).toUpperCase() || '??'}
                          </div>}
                      <div className="min-w-0">
                        <div className="font-medium text-p900 truncate">{`${emp?.first_name || ''} ${emp?.last_name || ''}`.trim() || '—'}</div>
                        <div className="text-xs text-g500 truncate">{emp?.job_title || ''}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-[11px] px-2 py-0.5 rounded-md font-medium border ${ENTITY_COLORS[emp?.entity] || 'bg-g50 text-g600 border-g200'}`}>
                      {labelFor(ENTITIES, emp?.entity)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-g600">
                    {fmtDate(r.initiated_date)}
                    {overdue && <div className="text-[11px] text-rose-600 font-medium">{days}d ago</div>}
                  </td>
                  <td className="px-4 py-3 text-xs text-g600">{fmtDate(r.last_working_date)}</td>
                  <td className="px-4 py-3 w-[180px]">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-g100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${pct === 100 ? 'bg-green-500' : pct >= 50 ? 'bg-p500' : 'bg-amber-500'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-g600 tabular-nums">{progress.done}/{progress.total}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${status.cls}`}>{status.label}</span>
                  </td>
                  <td className="px-4 py-3">
                    {r.certificate_url && <Award size={14} className="text-amber-600" title="Certificate issued" />}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Tile({ label, value, accent, icon, onClick, highlight }) {
  return (
    <button
      onClick={onClick}
      className={`text-left rounded-2xl border-[1.5px] p-4 transition cursor-pointer bg-white ${highlight ? 'border-amber-300' : 'border-g100 hover:border-p300'}`}
    >
      <div className="text-[11px] font-semibold uppercase tracking-wider text-g400 flex items-center gap-1.5">
        <span className={accent}>{icon}</span>{label}
      </div>
      <div className={`text-3xl font-bold tracking-tight mt-1 ${accent}`}>{value}</div>
    </button>
  )
}

function Filter({ value, onChange, options, placeholder }) {
  return (
    <div className="relative">
      <select value={value} onChange={e => onChange(e.target.value)}
        className="appearance-none pl-3 pr-8 py-2 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none cursor-pointer focus:border-p500 focus:ring-3 focus:ring-p600/10">
        <option value="__all__">{placeholder}</option>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-g400 pointer-events-none text-xs">▾</span>
    </div>
  )
}
