import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Users, Search, UserPlus, Filter } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'
import { Show } from '../../components/auth/RoleGuard'
import {
  ENTITIES, DIVISIONS, STATUSES, ENTITY_COLORS, labelFor,
} from '../../lib/hrConstants'

const ALL = '__all__'

function statusBadge(status) {
  const s = STATUSES.find(x => x.value === status)
  return s
    ? <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${s.cls}`}>{s.label}</span>
    : <span className="text-[11px] text-g500">—</span>
}

function entityBadge(entity) {
  const cls = ENTITY_COLORS[entity] || 'bg-g50 text-g600 border-g200'
  return <span className={`text-[11px] px-2 py-0.5 rounded-md font-medium border ${cls}`}>{labelFor(ENTITIES, entity)}</span>
}

export default function DirectoryPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [entity, setEntity] = useState(ALL)
  const [division, setDivision] = useState(ALL)
  const [status, setStatus] = useState('active')
  const navigate = useNavigate()
  const role = useAuthStore(s => s.profile?.role || 'employee')

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      // RLS automatically scopes the result set:
      //   admin   -> all employees
      //   manager -> own row + direct reports
      //   employee-> own row only
      const { data, error } = await supabase
        .from('employees')
        .select('id, first_name, last_name, full_name_ar, job_title, email, photo_url, entity, division, role, employment_type, status, manager_id, hire_date')
        .order('first_name', { ascending: true })
      if (error) throw error
      setRows(data || [])
    } catch (e) {
      console.error('directory load failed', e)
      setRows([])
    } finally {
      setLoading(false)
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter(r => {
      if (entity   !== ALL && r.entity   !== entity)   return false
      if (division !== ALL && r.division !== division) return false
      if (status   !== ALL && r.status   !== status)   return false
      if (!q) return true
      const hay = `${r.first_name || ''} ${r.last_name || ''} ${r.full_name_ar || ''} ${r.job_title || ''} ${r.email || ''}`.toLowerCase()
      return hay.includes(q)
    })
  }, [rows, search, entity, division, status])

  const counts = useMemo(() => {
    const total = rows.length
    const byEntity = ENTITIES.map(e => ({ ...e, n: rows.filter(r => r.entity === e.value).length }))
    return { total, byEntity }
  }, [rows])

  function initials(r) {
    return ((r.first_name?.[0] || '') + (r.last_name?.[0] || '')).toUpperCase() || '??'
  }

  return (
    <div className="w-full">
      <div className="flex justify-between items-start mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight flex items-center gap-2">
            <Users size={22} className="text-p400" /> Directory
          </h1>
          <p className="text-sm text-g600 mt-1">
            {counts.total} {counts.total === 1 ? 'person' : 'people'} visible {role === 'employee' ? '(your record)' : role === 'manager' ? '(you + direct reports)' : ''}
          </p>
        </div>
        <Show when={['admin']}>
          <button
            onClick={() => navigate('/hr/directory/new')}
            className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5"
          >
            <UserPlus size={14} /> Add Employee
          </button>
        </Show>
      </div>

      {/* Entity stat strip */}
      <div className="grid grid-cols-6 gap-3 mb-6">
        {counts.byEntity.map(e => (
          <button
            key={e.value}
            onClick={() => setEntity(entity === e.value ? ALL : e.value)}
            className={`text-left rounded-xl border-[1.5px] p-3.5 transition cursor-pointer ${entity === e.value ? 'border-p500 bg-p50' : 'border-g100 bg-white hover:border-p300'}`}
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider text-g400">{e.short}</div>
            <div className="text-2xl font-bold text-p900 mt-1">{e.n}</div>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2.5 mb-5 items-center">
        <div className="relative">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-g400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search name, role, email…"
            className="pl-9 pr-4 py-2 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none w-[280px] focus:border-p500 focus:ring-3 focus:ring-p600/10 placeholder:text-g400"
          />
        </div>
        <Select value={division} onChange={setDivision} placeholder="All divisions" options={DIVISIONS} icon={<Filter size={12} />} />
        <Select value={status}   onChange={setStatus}   placeholder="All statuses"  options={STATUSES} />
        {(entity !== ALL || division !== ALL || status !== 'active' || search) && (
          <button
            onClick={() => { setEntity(ALL); setDivision(ALL); setStatus('active'); setSearch('') }}
            className="text-xs text-p600 hover:text-p700 cursor-pointer ml-1"
          >
            Clear
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-g50 border-b border-g100">
            <tr className="text-left text-[11px] uppercase tracking-wider text-g500">
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Job title</th>
              <th className="px-4 py-3 font-semibold">Entity</th>
              <th className="px-4 py-3 font-semibold">Division</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-g400">Loading directory…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-g400">
                {rows.length === 0 ? 'No employees visible to you yet.' : 'No matches for the current filters.'}
              </td></tr>
            ) : filtered.map(r => (
              <tr
                key={r.id}
                onClick={() => navigate(`/hr/directory/${r.id}`)}
                className="border-b border-g100 last:border-0 hover:bg-p50/40 cursor-pointer transition"
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {r.photo_url
                      ? <img src={r.photo_url} alt="" className="w-9 h-9 rounded-full object-cover" />
                      : <div className="w-9 h-9 rounded-full bg-p600 text-white flex items-center justify-center text-xs font-semibold">{initials(r)}</div>}
                    <div className="min-w-0">
                      <div className="font-medium text-p900 truncate">{`${r.first_name || ''} ${r.last_name || ''}`.trim() || '—'}</div>
                      <div className="text-xs text-g500 truncate">{r.email || ''}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-g700">{r.job_title || '—'}</td>
                <td className="px-4 py-3">{entityBadge(r.entity)}</td>
                <td className="px-4 py-3 text-g700">{labelFor(DIVISIONS, r.division)}</td>
                <td className="px-4 py-3">
                  <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${
                    r.role === 'admin'   ? 'bg-p100 text-p700 border-p200' :
                    r.role === 'manager' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                           'bg-g50 text-g600 border-g200'
                  }`}>{r.role || 'employee'}</span>
                </td>
                <td className="px-4 py-3">{statusBadge(r.status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Select({ value, onChange, options, placeholder, icon }) {
  return (
    <div className="relative">
      {icon && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-g400">{icon}</span>}
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className={`appearance-none ${icon ? 'pl-8' : 'pl-3'} pr-8 py-2 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none cursor-pointer focus:border-p500 focus:ring-3 focus:ring-p600/10`}
      >
        <option value="__all__">{placeholder}</option>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-g400 pointer-events-none text-xs">▾</span>
    </div>
  )
}
