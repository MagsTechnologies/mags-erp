import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, Search, Plus, Flame, ShieldAlert, CheckCircle2, Inbox,
  Eye, Lock, Calendar,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'
import { ENTITIES, ENTITY_COLORS, labelFor } from '../../lib/hrConstants'
import {
  ISSUE_TYPES, ISSUE_PRIORITIES, ISSUE_STATUSES, CONFIDENTIALITY_LEVELS,
  issueTypeLabel, issuePriorityMeta, issueStatusMeta, confidentialityMeta,
  isComplianceAutoFlag,
} from '../../lib/issueConstants'

const ALL = '__all__'
const OPEN_STATUSES = ['open','investigating','action_taken','escalated']

function fmtDate(d) {
  if (!d) return '—'
  const dt = new Date(d)
  return isNaN(dt) ? d : dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function daysOpen(d) {
  if (!d) return 0
  return Math.floor((Date.now() - new Date(d).getTime()) / (1000 * 60 * 60 * 24))
}

export default function IssuesListPage() {
  const navigate = useNavigate()
  const [qs] = useSearchParams()
  const myRole = useAuthStore(s => s.profile?.role) || 'employee'
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [type, setType]         = useState(qs.get('type')     || ALL)
  const [status, setStatus]     = useState(qs.get('status')   || 'open')
  const [priority, setPriority] = useState(qs.get('priority') || ALL)
  const [confid, setConfid]     = useState(qs.get('confid')   || ALL)
  const [entity, setEntity]     = useState(qs.get('entity')   || ALL)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      // RLS narrows the result set per role automatically.
      const { data, error } = await supabase
        .from('issues')
        .select(`
          id, issue_type, subject, priority, status, confidentiality_level,
          reported_date, entity, employee_id, assigned_to, resolved_date,
          employee:employee_id    ( id, first_name, last_name, photo_url, entity ),
          assignee:assigned_to    ( id, first_name, last_name, photo_url ),
          reporter:reported_by    ( id, first_name, last_name )
        `)
        .order('reported_date', { ascending: false })
      if (error) throw error
      setRows(data || [])
    } catch (e) {
      console.error('issues load failed', e)
      setRows([])
    } finally {
      setLoading(false)
    }
  }

  const tiles = useMemo(() => {
    const open      = rows.filter(r => OPEN_STATUSES.includes(r.status)).length
    const critical  = rows.filter(r => r.priority === 'critical' && OPEN_STATUSES.includes(r.status)).length
    const compliance= rows.filter(r => isComplianceAutoFlag(r) && OPEN_STATUSES.includes(r.status)).length
    const resolved  = rows.filter(r => r.status === 'resolved' || r.status === 'closed').length
    return { open, critical, compliance, resolved }
  }, [rows])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter(r => {
      if (status === 'open' && !OPEN_STATUSES.includes(r.status)) return false
      if (status !== ALL && status !== 'open' && r.status !== status) return false
      if (type !== ALL && r.issue_type !== type) return false
      if (priority !== ALL && r.priority !== priority) return false
      if (confid !== ALL && r.confidentiality_level !== confid) return false
      if (entity !== ALL && r.entity !== entity) return false
      if (!q) return true
      const subj = (r.subject || '').toLowerCase()
      const empName = `${r.employee?.first_name || ''} ${r.employee?.last_name || ''}`.toLowerCase()
      return subj.includes(q) || empName.includes(q)
    })
  }, [rows, search, type, status, priority, confid, entity])

  return (
    <div className="w-full">
      <div className="flex justify-between items-start mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight flex items-center gap-2">
            <AlertTriangle size={22} className="text-p400" /> Issues & Incidents
          </h1>
          <p className="text-sm text-g600 mt-1">
            Disciplinary, grievance, complaint, safety, performance, attendance and compliance cases.
          </p>
        </div>
        <button onClick={() => navigate('/hr/issues/new')}
          className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5">
          <Plus size={14} /> Report issue
        </button>
      </div>

      {/* Tiles */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <Tile label="Open"          value={tiles.open}       icon={<Inbox size={16} />}        accent="text-p900"      onClick={() => setStatus('open')} />
        <Tile label="Critical"      value={tiles.critical}   icon={<Flame size={16} />}        accent="text-rose-600"  onClick={() => { setPriority('critical'); setStatus('open') }} highlight={tiles.critical > 0} />
        <Tile label="Compliance"    value={tiles.compliance} icon={<ShieldAlert size={16} />}  accent="text-rose-700"  onClick={() => { setType('compliance_violation'); setStatus('open') }} highlight={tiles.compliance > 0} />
        <Tile label="Resolved"      value={tiles.resolved}   icon={<CheckCircle2 size={16} />} accent="text-green-600" onClick={() => setStatus('resolved')} />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2.5 mb-5 items-center">
        <div className="relative">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-g400" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search subject or employee…"
            className="pl-9 pr-4 py-2 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none w-[280px] focus:border-p500 focus:ring-3 focus:ring-p600/10 placeholder:text-g400" />
        </div>
        <Filter value={status}   onChange={setStatus}   placeholder="All statuses"  options={[{ value: 'open', label: 'Any open' }, ...ISSUE_STATUSES]} />
        <Filter value={type}     onChange={setType}     placeholder="All types"     options={ISSUE_TYPES} />
        <Filter value={priority} onChange={setPriority} placeholder="All priority"  options={ISSUE_PRIORITIES} />
        {(myRole === 'admin' || myRole === 'manager') && (
          <Filter value={confid} onChange={setConfid} placeholder="All confid."  options={CONFIDENTIALITY_LEVELS} />
        )}
        <Filter value={entity}   onChange={setEntity}   placeholder="All entities" options={ENTITIES} />
        {(status !== 'open' || type !== ALL || priority !== ALL || confid !== ALL || entity !== ALL || search) && (
          <button onClick={() => { setStatus('open'); setType(ALL); setPriority(ALL); setConfid(ALL); setEntity(ALL); setSearch('') }}
            className="text-xs text-p600 hover:text-p700 cursor-pointer ml-1">Clear</button>
        )}
      </div>

      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-g50 border-b border-g100">
            <tr className="text-left text-[11px] uppercase tracking-wider text-g500">
              <th className="px-4 py-3 font-semibold">Subject</th>
              <th className="px-4 py-3 font-semibold">Employee</th>
              <th className="px-4 py-3 font-semibold">Type</th>
              <th className="px-4 py-3 font-semibold">Priority</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Reported</th>
              <th className="px-4 py-3 font-semibold w-12"></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="px-4 py-12 text-center text-g400">Loading…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-12 text-center text-g400">
                {rows.length === 0 ? 'No issues visible to you yet.' : 'No matches for the current filters.'}
              </td></tr>
            ) : filtered.map(r => {
              const days = daysOpen(r.reported_date)
              const stale = OPEN_STATUSES.includes(r.status) && days > 7
              const auto = isComplianceAutoFlag(r)
              const pm = issuePriorityMeta(r.priority)
              const sm = issueStatusMeta(r.status)
              const cm = confidentialityMeta(r.confidentiality_level)
              const emp = r.employee
              return (
                <tr key={r.id}
                  onClick={() => navigate(`/hr/issues/${r.id}`)}
                  className="border-b border-g100 last:border-0 hover:bg-p50/40 cursor-pointer transition">
                  <td className="px-4 py-3">
                    <div className="flex items-start gap-2">
                      {auto && <ShieldAlert size={14} className="text-rose-600 shrink-0 mt-0.5" title="Compliance violation in regulated entity" />}
                      <div className="min-w-0">
                        <div className="font-medium text-p900 truncate">{r.subject || '(no subject)'}</div>
                        <div className="text-[11px] text-g500 flex items-center gap-1.5 mt-0.5">
                          {r.confidentiality_level !== 'standard' && (
                            <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${cm.cls}`}>
                              <Lock size={9} className="inline mr-0.5" />{cm.label}
                            </span>
                          )}
                          {r.entity && (
                            <span className={`text-[10px] px-1.5 py-0.5 rounded border ${ENTITY_COLORS[r.entity] || 'bg-g50 text-g600 border-g200'}`}>
                              {labelFor(ENTITIES, r.entity)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {emp ? (
                      <div className="flex items-center gap-2 min-w-0">
                        {emp.photo_url
                          ? <img src={emp.photo_url} alt="" className="w-7 h-7 rounded-full object-cover" />
                          : <div className="w-7 h-7 rounded-full bg-p600 text-white flex items-center justify-center text-[10px] font-semibold shrink-0">
                              {((emp.first_name?.[0] || '') + (emp.last_name?.[0] || '')).toUpperCase() || '??'}
                            </div>}
                        <span className="text-g700 truncate">{`${emp.first_name || ''} ${emp.last_name || ''}`.trim()}</span>
                      </div>
                    ) : <span className="text-g400 text-xs">—</span>}
                  </td>
                  <td className="px-4 py-3 text-g700 text-xs">{issueTypeLabel(r.issue_type)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${pm.cls}`}>{pm.label}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${sm.cls}`}>{sm.label}</span>
                  </td>
                  <td className={`px-4 py-3 text-xs ${stale ? 'text-rose-600 font-medium' : 'text-g600'}`}>
                    {fmtDate(r.reported_date)}
                    {stale && <div className="text-[11px]">{days}d open</div>}
                  </td>
                  <td className="px-4 py-3">
                    {r.assignee && (
                      <div className="w-7 h-7 rounded-full bg-p400 text-white flex items-center justify-center text-[10px] font-semibold" title={`Assigned: ${r.assignee.first_name} ${r.assignee.last_name}`}>
                        {((r.assignee.first_name?.[0] || '') + (r.assignee.last_name?.[0] || '')).toUpperCase()}
                      </div>
                    )}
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
    <button onClick={onClick}
      className={`text-left rounded-2xl border-[1.5px] p-4 transition cursor-pointer bg-white ${highlight ? 'border-rose-300' : 'border-g100 hover:border-p300'}`}>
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
