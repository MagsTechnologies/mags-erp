import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileSignature, Search, Plus, AlertTriangle, Clock, CheckCircle2, FileWarning } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { Show } from '../../components/auth/RoleGuard'
import { ENTITIES, ENTITY_COLORS, labelFor } from '../../lib/hrConstants'
import {
  CONTRACT_TYPES, CONTRACT_STATUSES, statusBadgeCls, statusLabel, typeLabel, daysUntil,
} from '../../lib/contractConstants'

const ALL = '__all__'

function fmtDate(d) {
  if (!d) return '—'
  const dt = new Date(d)
  if (isNaN(dt)) return d
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function fmtMoney(amount, currency) {
  if (amount == null || amount === '') return '—'
  return `${Number(amount).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${currency || ''}`.trim()
}

export default function ContractsListPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [entity, setEntity] = useState(ALL)
  const [type, setType] = useState(ALL)
  const [status, setStatus] = useState(ALL)
  const navigate = useNavigate()

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('contracts')
        .select(`
          id, contract_type, entity, title, start_date, end_date, salary, currency,
          status, version, governed_by, contract_file_url, renewal_date,
          employee_id,
          employees:employee_id ( id, first_name, last_name, job_title, photo_url )
        `)
        .order('created_at', { ascending: false })
      if (error) throw error
      setRows(data || [])
    } catch (e) {
      console.error('contracts load failed', e)
      setRows([])
    } finally {
      setLoading(false)
    }
  }

  const tiles = useMemo(() => {
    const active        = rows.filter(r => r.status === 'active')
    const pending       = rows.filter(r => r.status === 'pending_signature')
    const expiringSoon  = rows.filter(r => r.status === 'active' && r.end_date && daysUntil(r.end_date) <= 30 && daysUntil(r.end_date) >= 0)
    const expired       = rows.filter(r => r.status === 'expired' || (r.status === 'active' && r.end_date && daysUntil(r.end_date) < 0))
    return { total: rows.length, active: active.length, pending: pending.length, expiringSoon: expiringSoon.length, expired: expired.length }
  }, [rows])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter(r => {
      if (entity !== ALL && r.entity !== entity) return false
      if (type   !== ALL && r.contract_type !== type) return false
      if (status !== ALL && r.status !== status) return false
      if (!q) return true
      const name = `${r.employees?.first_name || ''} ${r.employees?.last_name || ''}`.toLowerCase()
      return name.includes(q) || (r.title || '').toLowerCase().includes(q)
    })
  }, [rows, search, entity, type, status])

  return (
    <div className="w-full">
      <div className="flex justify-between items-start mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight flex items-center gap-2">
            <FileSignature size={22} className="text-p400" /> Contracts
          </h1>
          <p className="text-sm text-g600 mt-1">Employment, freelance, consulting and partner agreements across all entities.</p>
        </div>
        <Show when={['admin']}>
          <button
            onClick={() => navigate('/hr/contracts/new')}
            className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5"
          >
            <Plus size={14} /> New Contract
          </button>
        </Show>
      </div>

      {/* Dashboard tiles */}
      <div className="grid grid-cols-5 gap-4 mb-6">
        <Tile label="Total"           value={tiles.total}        accent="text-p900"        icon={<FileSignature size={16} />} onClick={() => { setStatus(ALL) }} />
        <Tile label="Active"          value={tiles.active}       accent="text-green-600"   icon={<CheckCircle2 size={16} />}  onClick={() => setStatus('active')} />
        <Tile label="Pending"         value={tiles.pending}      accent="text-amber-600"   icon={<Clock size={16} />}         onClick={() => setStatus('pending_signature')} />
        <Tile label="Expiring 30d"    value={tiles.expiringSoon} accent="text-orange-600"  icon={<AlertTriangle size={16} />} onClick={() => setStatus('active')} highlight={tiles.expiringSoon > 0} />
        <Tile label="Expired"         value={tiles.expired}      accent="text-rose-600"    icon={<FileWarning size={16} />}   onClick={() => setStatus('expired')} highlight={tiles.expired > 0} />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2.5 mb-5 items-center">
        <div className="relative">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-g400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search employee or title…"
            className="pl-9 pr-4 py-2 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none w-[280px] focus:border-p500 focus:ring-3 focus:ring-p600/10 placeholder:text-g400"
          />
        </div>
        <Filter value={entity} onChange={setEntity} placeholder="All entities" options={ENTITIES} />
        <Filter value={type}   onChange={setType}   placeholder="All types"    options={CONTRACT_TYPES} />
        <Filter value={status} onChange={setStatus} placeholder="All statuses" options={CONTRACT_STATUSES} />
        {(entity !== ALL || type !== ALL || status !== ALL || search) && (
          <button
            onClick={() => { setEntity(ALL); setType(ALL); setStatus(ALL); setSearch('') }}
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
              <th className="px-4 py-3 font-semibold">Employee</th>
              <th className="px-4 py-3 font-semibold">Type</th>
              <th className="px-4 py-3 font-semibold">Entity</th>
              <th className="px-4 py-3 font-semibold">Period</th>
              <th className="px-4 py-3 font-semibold">Salary</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-g400">Loading contracts…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-g400">
                {rows.length === 0 ? 'No contracts on file yet.' : 'No matches for the current filters.'}
              </td></tr>
            ) : filtered.map(r => {
              const days = r.end_date ? daysUntil(r.end_date) : null
              const expiringClass = r.status === 'active' && days != null && days >= 0 && days <= 30 ? 'text-orange-600 font-medium' : 'text-g600'
              return (
                <tr
                  key={r.id}
                  onClick={() => navigate(`/hr/contracts/${r.id}`)}
                  className="border-b border-g100 last:border-0 hover:bg-p50/40 cursor-pointer transition"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {r.employees?.photo_url
                        ? <img src={r.employees.photo_url} alt="" className="w-9 h-9 rounded-full object-cover" />
                        : <div className="w-9 h-9 rounded-full bg-p600 text-white flex items-center justify-center text-xs font-semibold">
                            {((r.employees?.first_name?.[0] || '') + (r.employees?.last_name?.[0] || '')).toUpperCase() || '??'}
                          </div>}
                      <div className="min-w-0">
                        <div className="font-medium text-p900 truncate">
                          {`${r.employees?.first_name || ''} ${r.employees?.last_name || ''}`.trim() || '—'}
                        </div>
                        <div className="text-xs text-g500 truncate">{r.title || r.employees?.job_title || ''}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-g700">{typeLabel(r.contract_type)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-[11px] px-2 py-0.5 rounded-md font-medium border ${ENTITY_COLORS[r.entity] || 'bg-g50 text-g600 border-g200'}`}>
                      {labelFor(ENTITIES, r.entity)}
                    </span>
                  </td>
                  <td className={`px-4 py-3 text-xs ${expiringClass}`}>
                    {fmtDate(r.start_date)}{r.end_date ? ` → ${fmtDate(r.end_date)}` : ''}
                    {days != null && days >= 0 && days <= 30 && r.status === 'active' && (
                      <div className="text-[11px] text-orange-600">in {days} day{days !== 1 ? 's' : ''}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-g700 tabular-nums">{fmtMoney(r.salary, r.currency)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${statusBadgeCls(r.status)}`}>
                      {statusLabel(r.status)}
                    </span>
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
      <div className={`text-[11px] font-semibold uppercase tracking-wider text-g400 flex items-center gap-1.5`}>
        <span className={accent}>{icon}</span>{label}
      </div>
      <div className={`text-3xl font-bold tracking-tight mt-1 ${accent}`}>{value}</div>
    </button>
  )
}

function Filter({ value, onChange, options, placeholder }) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="appearance-none pl-3 pr-8 py-2 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none cursor-pointer focus:border-p500 focus:ring-3 focus:ring-p600/10"
      >
        <option value="__all__">{placeholder}</option>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-g400 pointer-events-none text-xs">▾</span>
    </div>
  )
}
