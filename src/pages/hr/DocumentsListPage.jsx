import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ShieldCheck, Search, Send, AlertTriangle, CheckCircle2, Clock, FileWarning,
  FileText, Settings2, Loader2,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { Show } from '../../components/auth/RoleGuard'
import { ENTITIES, ENTITY_COLORS, labelFor } from '../../lib/hrConstants'
import {
  DOCUMENT_TYPES, DOCUMENT_STATUSES, docStatusCls, docStatusLabel, docTypeLabel, daysUntilDoc,
} from '../../lib/documentConstants'

const ALL = '__all__'

function fmtDate(d) {
  if (!d) return '—'
  const dt = new Date(d)
  if (isNaN(dt)) return d
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function DocumentsListPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [type, setType] = useState(ALL)
  const [status, setStatus] = useState(ALL)
  const [entity, setEntity] = useState(ALL)
  const [bulkSending, setBulkSending] = useState(false)
  const [bulkMsg, setBulkMsg] = useState(null)
  const navigate = useNavigate()

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('employee_documents')
        .select(`
          id, document_name, document_type, status, sent_date, viewed_date,
          signed_date, expiry_date, version, signed_file_url,
          employee_id,
          employees:employee_id ( id, first_name, last_name, photo_url, entity, job_title )
        `)
        .order('created_at', { ascending: false })
      if (error) throw error
      setRows(data || [])
    } catch (e) {
      console.error('documents load failed', e)
      setRows([])
    } finally {
      setLoading(false)
    }
  }

  async function bulkSendNotSent() {
    setBulkSending(true); setBulkMsg(null)
    try {
      const ids = rows.filter(r => r.status === 'not_sent').map(r => r.id)
      if (ids.length === 0) { setBulkMsg('No documents in "not sent" status.'); return }
      const now = new Date().toISOString()
      const { error } = await supabase
        .from('employee_documents')
        .update({ status: 'sent', sent_date: now })
        .in('id', ids)
      if (error) throw error
      setBulkMsg(`Sent ${ids.length} document${ids.length !== 1 ? 's' : ''}.`)
      await load()
    } catch (e) {
      setBulkMsg('Bulk send failed: ' + e.message)
    } finally {
      setBulkSending(false)
    }
  }

  const tiles = useMemo(() => {
    const total      = rows.length
    const notSent    = rows.filter(r => r.status === 'not_sent').length
    const inFlight   = rows.filter(r => r.status === 'sent' || r.status === 'viewed').length
    const signed     = rows.filter(r => r.status === 'signed').length
    const expiringSoon = rows.filter(r => {
      if (r.status !== 'signed' || !r.expiry_date) return false
      const d = daysUntilDoc(r.expiry_date)
      return d != null && d >= 0 && d <= 30
    }).length
    const expired    = rows.filter(r => r.status === 'expired'
      || (r.status === 'signed' && r.expiry_date && daysUntilDoc(r.expiry_date) < 0)).length
    return { total, notSent, inFlight, signed, expiringSoon, expired }
  }, [rows])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter(r => {
      if (type   !== ALL && r.document_type !== type)   return false
      if (status !== ALL && r.status        !== status) return false
      if (entity !== ALL && r.employees?.entity !== entity) return false
      if (!q) return true
      const name = `${r.employees?.first_name || ''} ${r.employees?.last_name || ''}`.toLowerCase()
      return name.includes(q) || (r.document_name || '').toLowerCase().includes(q)
    })
  }, [rows, search, type, status, entity])

  return (
    <div className="w-full">
      <div className="flex justify-between items-start mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight flex items-center gap-2">
            <ShieldCheck size={22} className="text-p400" /> Document Compliance
          </h1>
          <p className="text-sm text-g600 mt-1">NDAs, compliance acks, handbook signatures and policy attestations.</p>
        </div>
        <Show when={['admin']}>
          <div className="flex gap-2">
            <button
              onClick={bulkSendNotSent}
              disabled={bulkSending || tiles.notSent === 0}
              className="px-4 py-2.5 border-[1.5px] border-g200 bg-white text-g700 rounded-xl text-sm font-medium hover:border-p400 hover:text-p700 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              {bulkSending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              Send all pending ({tiles.notSent})
            </button>
            <button
              onClick={() => navigate('/hr/documents/templates')}
              className="px-4 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5"
            >
              <Settings2 size={14} /> Templates
            </button>
          </div>
        </Show>
      </div>

      {bulkMsg && <div className="text-sm bg-p50 text-p700 border border-p200 px-3.5 py-2.5 rounded-lg mb-5">{bulkMsg}</div>}

      {/* Dashboard tiles */}
      <div className="grid grid-cols-6 gap-3 mb-6">
        <Tile label="Total"        value={tiles.total}        icon={<FileText size={16} />}    accent="text-p900"       onClick={() => setStatus(ALL)} />
        <Tile label="Not sent"     value={tiles.notSent}      icon={<Clock size={16} />}       accent="text-g500"       onClick={() => setStatus('not_sent')} highlight={tiles.notSent > 0} />
        <Tile label="In flight"    value={tiles.inFlight}     icon={<Send size={16} />}        accent="text-blue-600"   onClick={() => setStatus('sent')} />
        <Tile label="Signed"       value={tiles.signed}       icon={<CheckCircle2 size={16}/>} accent="text-green-600"  onClick={() => setStatus('signed')} />
        <Tile label="Expiring 30d" value={tiles.expiringSoon} icon={<AlertTriangle size={16}/>}accent="text-orange-600" onClick={() => setStatus('signed')} highlight={tiles.expiringSoon > 0} />
        <Tile label="Expired"      value={tiles.expired}      icon={<FileWarning size={16}/>}  accent="text-rose-600"   onClick={() => setStatus('expired')} highlight={tiles.expired > 0} />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2.5 mb-5 items-center">
        <div className="relative">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-g400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search employee or document…"
            className="pl-9 pr-4 py-2 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none w-[280px] focus:border-p500 focus:ring-3 focus:ring-p600/10 placeholder:text-g400"
          />
        </div>
        <Filter value={type}   onChange={setType}   placeholder="All types"    options={DOCUMENT_TYPES} />
        <Filter value={status} onChange={setStatus} placeholder="All statuses" options={DOCUMENT_STATUSES} />
        <Filter value={entity} onChange={setEntity} placeholder="All entities" options={ENTITIES} />
        {(type !== ALL || status !== ALL || entity !== ALL || search) && (
          <button onClick={() => { setType(ALL); setStatus(ALL); setEntity(ALL); setSearch('') }}
            className="text-xs text-p600 hover:text-p700 cursor-pointer ml-1">Clear</button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-g50 border-b border-g100">
            <tr className="text-left text-[11px] uppercase tracking-wider text-g500">
              <th className="px-4 py-3 font-semibold">Employee</th>
              <th className="px-4 py-3 font-semibold">Document</th>
              <th className="px-4 py-3 font-semibold">Entity</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Sent / Signed</th>
              <th className="px-4 py-3 font-semibold">Expires</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-g400">Loading documents…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-g400">
                {rows.length === 0
                  ? 'No documents yet — they\'re auto-generated when an employee is created.'
                  : 'No matches for the current filters.'}
              </td></tr>
            ) : filtered.map(r => {
              const emp = r.employees
              const days = r.expiry_date ? daysUntilDoc(r.expiry_date) : null
              const expiringSoon = r.status === 'signed' && days != null && days >= 0 && days <= 30
              const expiredVisually = r.status === 'expired' || (r.status === 'signed' && days != null && days < 0)
              return (
                <tr
                  key={r.id}
                  onClick={() => navigate(`/hr/documents/${r.id}`)}
                  className="border-b border-g100 last:border-0 hover:bg-p50/40 cursor-pointer transition"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {emp?.photo_url
                        ? <img src={emp.photo_url} alt="" className="w-9 h-9 rounded-full object-cover" />
                        : <div className="w-9 h-9 rounded-full bg-p600 text-white flex items-center justify-center text-xs font-semibold">
                            {((emp?.first_name?.[0] || '') + (emp?.last_name?.[0] || '')).toUpperCase() || '??'}
                          </div>}
                      <div className="min-w-0">
                        <div className="font-medium text-p900 truncate">
                          {`${emp?.first_name || ''} ${emp?.last_name || ''}`.trim() || '—'}
                        </div>
                        <div className="text-xs text-g500 truncate">{emp?.job_title || ''}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-p900 font-medium truncate">{r.document_name}</div>
                    <div className="text-xs text-g500">{docTypeLabel(r.document_type)} · v{r.version}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-[11px] px-2 py-0.5 rounded-md font-medium border ${ENTITY_COLORS[emp?.entity] || 'bg-g50 text-g600 border-g200'}`}>
                      {labelFor(ENTITIES, emp?.entity)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${docStatusCls(r.status)}`}>
                      {docStatusLabel(r.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-g600">
                    {r.signed_date
                      ? <>signed {fmtDate(r.signed_date)}</>
                      : r.sent_date
                        ? <>sent {fmtDate(r.sent_date)}</>
                        : <span className="text-g400">—</span>}
                  </td>
                  <td className={`px-4 py-3 text-xs ${expiredVisually ? 'text-rose-600 font-medium' : expiringSoon ? 'text-orange-600 font-medium' : 'text-g600'}`}>
                    {r.expiry_date ? (
                      <>
                        {fmtDate(r.expiry_date)}
                        {days != null && days >= 0 && days <= 30 && r.status === 'signed' && (
                          <div className="text-[11px]">in {days}d</div>
                        )}
                      </>
                    ) : <span className="text-g400">No expiry</span>}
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
