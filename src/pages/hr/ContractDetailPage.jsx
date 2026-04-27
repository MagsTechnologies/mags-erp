import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, Edit3, Download, FileSignature, Calendar, Banknote, Scale,
  AlertCircle, FileText, History as HistoryIcon, ExternalLink,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { Show } from '../../components/auth/RoleGuard'
import { ENTITIES, ENTITY_COLORS, labelFor } from '../../lib/hrConstants'
import {
  CONTRACT_TYPES, statusBadgeCls, statusLabel, typeLabel, daysUntil,
} from '../../lib/contractConstants'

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

export default function ContractDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [c, setC] = useState(null)
  const [parent, setParent] = useState(null)
  const [renewals, setRenewals] = useState([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState(null)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => { load() }, [id])

  async function load() {
    setLoading(true); setErr(null)
    try {
      const { data, error } = await supabase
        .from('contracts')
        .select(`
          *,
          employees:employee_id ( id, first_name, last_name, job_title, photo_url, email )
        `)
        .eq('id', id)
        .single()
      if (error) throw error
      setC(data)

      const tasks = []
      if (data.parent_contract_id) {
        tasks.push(
          supabase.from('contracts').select('id, title, contract_type, version, start_date, status')
            .eq('id', data.parent_contract_id).single()
            .then(({ data }) => setParent(data))
        )
      } else { setParent(null) }

      tasks.push(
        supabase.from('contracts').select('id, title, contract_type, version, start_date, status')
          .eq('parent_contract_id', id)
          .order('version', { ascending: false })
          .then(({ data }) => setRenewals(data || []))
      )
      await Promise.all(tasks)
    } catch (e) {
      setErr(e.message || 'Could not load contract')
      setC(null)
    } finally {
      setLoading(false)
    }
  }

  async function downloadFile() {
    if (!c?.contract_file_url) return
    setDownloading(true)
    try {
      const { data, error } = await supabase.storage.from('contracts').createSignedUrl(c.contract_file_url, 60)
      if (error) throw error
      window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
    } catch (e) {
      setErr('Download failed: ' + e.message)
    } finally {
      setDownloading(false)
    }
  }

  if (loading) return <div className="text-center text-sm text-g400 py-20">Loading…</div>

  if (err || !c) {
    return (
      <div className="max-w-md mx-auto bg-white border-[1.5px] border-g100 rounded-2xl p-8 text-center mt-12">
        <AlertCircle size={28} className="text-rose-500 mx-auto mb-3" />
        <h2 className="text-base font-semibold text-p900 mb-1">Contract unavailable</h2>
        <p className="text-sm text-g600 mb-5">{err || 'No record found.'}</p>
        <button onClick={() => navigate('/hr/contracts')} className="px-4 py-2 bg-p600 text-white rounded-lg text-sm font-medium hover:bg-p700">
          Back to contracts
        </button>
      </div>
    )
  }

  const emp = c.employees
  const empName = `${emp?.first_name || ''} ${emp?.last_name || ''}`.trim() || '—'
  const days = c.end_date ? daysUntil(c.end_date) : null
  const expiringSoon = c.status === 'active' && days != null && days >= 0 && days <= 30
  const expired      = (c.status === 'expired') || (c.status === 'active' && days != null && days < 0)

  return (
    <div className="w-full max-w-5xl">
      <button
        onClick={() => navigate('/hr/contracts')}
        className="text-sm text-g600 hover:text-p700 transition cursor-pointer mb-4 flex items-center gap-1.5"
      >
        <ArrowLeft size={14} /> Back to contracts
      </button>

      {/* Hero */}
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6 mb-6 flex justify-between items-start gap-6">
        <div className="flex items-start gap-5 min-w-0">
          {emp?.photo_url
            ? <img src={emp.photo_url} alt={empName} className="w-16 h-16 rounded-full object-cover border-2 border-p100" />
            : <div className="w-16 h-16 rounded-full bg-p600 text-white flex items-center justify-center text-lg font-semibold">
                {((emp?.first_name?.[0] || '') + (emp?.last_name?.[0] || '')).toUpperCase() || '??'}
              </div>}
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${statusBadgeCls(c.status)}`}>
                {statusLabel(c.status)}
              </span>
              <span className={`text-[11px] px-2 py-0.5 rounded-md font-medium border ${ENTITY_COLORS[c.entity] || 'bg-g50 text-g600 border-g200'}`}>
                {labelFor(ENTITIES, c.entity)}
              </span>
              <span className="text-[11px] text-g500">v{c.version}</span>
            </div>
            <h1 className="text-xl font-semibold text-p900 tracking-tight truncate">
              {c.title || typeLabel(c.contract_type)}
            </h1>
            <div className="text-sm text-g600 mt-0.5 flex items-center gap-1.5">
              <Link to={`/hr/directory/${emp?.id}`} className="text-p600 hover:underline">{empName}</Link>
              <span className="text-g300">·</span>
              <span>{typeLabel(c.contract_type)}</span>
              <span className="text-g300">·</span>
              <span>{fmtDate(c.start_date)}{c.end_date ? ` → ${fmtDate(c.end_date)}` : ''}</span>
            </div>
          </div>
        </div>

        <div className="flex gap-2 shrink-0">
          {c.contract_file_url && (
            <button onClick={downloadFile} disabled={downloading}
              className="px-4 py-2 border-[1.5px] border-g200 bg-white text-p700 rounded-xl text-sm font-medium hover:border-p400 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
              <Download size={14} /> {downloading ? 'Opening…' : 'Open PDF'}
            </button>
          )}
          <Show when={['admin']}>
            <button onClick={() => navigate(`/hr/contracts/${c.id}/edit`)}
              className="px-4 py-2 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5">
              <Edit3 size={14} /> Edit
            </button>
          </Show>
        </div>
      </div>

      {/* Alerts */}
      {expiringSoon && (
        <Banner kind="warn">
          This contract expires in <strong>{days} day{days !== 1 ? 's' : ''}</strong> ({fmtDate(c.end_date)}).
          {' '}<Show when={['admin']}>
            <Link to={`/hr/contracts/new?employee=${emp?.id}`} className="underline ml-1">Start a renewal →</Link>
          </Show>
        </Banner>
      )}
      {expired && (
        <Banner kind="error">
          This contract has <strong>expired</strong>. Update status or attach a replacement.
        </Banner>
      )}

      {/* Detail grid */}
      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 space-y-6">
          <Card title="Term" icon={<Calendar size={16} />}>
            <Field label="Start"        value={fmtDate(c.start_date)} />
            <Field label="End"          value={c.end_date ? fmtDate(c.end_date) : 'Open-ended'} />
            <Field label="Probation"    value={c.probation_days != null ? `${c.probation_days} days` : '—'} />
            <Field label="Notice"       value={c.notice_period_days != null ? `${c.notice_period_days} days` : '—'} />
            <Field label="Renewal date" value={fmtDate(c.renewal_date)} />
          </Card>

          <Card title="Compensation" icon={<Banknote size={16} />}>
            <Field label="Salary" value={fmtMoney(c.salary, c.currency)} />
            {c.commission_structure && (
              <div>
                <div className="text-xs text-g500 mb-1">Commission structure</div>
                <pre className="text-xs bg-g50 border border-g100 rounded-lg p-3 overflow-auto">
{JSON.stringify(c.commission_structure, null, 2)}
                </pre>
              </div>
            )}
            {c.benefits && (
              <div>
                <div className="text-xs text-g500 mb-1">Benefits</div>
                <pre className="text-xs bg-g50 border border-g100 rounded-lg p-3 overflow-auto">
{JSON.stringify(c.benefits, null, 2)}
                </pre>
              </div>
            )}
          </Card>

          <Card title="Legal" icon={<Scale size={16} />}>
            <Field label="Type"           value={typeLabel(c.contract_type)} />
            <Field label="Governing law"  value={c.governed_by} />
            <Field label="Version"        value={`v${c.version}`} />
          </Card>

          {c.notes && (
            <Card title="Internal notes" icon={<FileSignature size={16} />}>
              <p className="text-sm text-g700 whitespace-pre-wrap">{c.notes}</p>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card title="Document" icon={<FileText size={16} />}>
            {c.contract_file_url ? (
              <button onClick={downloadFile} disabled={downloading}
                className="w-full text-left px-3 py-2 border border-g200 rounded-lg hover:border-p400 hover:bg-p50 transition cursor-pointer text-sm flex items-center justify-between gap-2">
                <span className="truncate text-p900 font-medium">{c.contract_file_url.split('/').pop()}</span>
                <ExternalLink size={13} className="text-g500 shrink-0" />
              </button>
            ) : (
              <div className="text-xs text-g400 italic">No file attached.</div>
            )}
          </Card>

          {(parent || renewals.length > 0) && (
            <Card title="Version history" icon={<HistoryIcon size={16} />}>
              {parent && (
                <Link to={`/hr/contracts/${parent.id}`} className="block px-3 py-2 border border-g200 rounded-lg hover:border-p400 hover:bg-p50 transition text-xs mb-2">
                  <div className="text-g500">Replaces</div>
                  <div className="text-p900 font-medium truncate">{parent.title || typeLabel(parent.contract_type)} · v{parent.version}</div>
                </Link>
              )}
              {renewals.map(r => (
                <Link key={r.id} to={`/hr/contracts/${r.id}`} className="block px-3 py-2 border border-g200 rounded-lg hover:border-p400 hover:bg-p50 transition text-xs mb-2">
                  <div className="text-g500">Renewed by</div>
                  <div className="text-p900 font-medium truncate">{r.title || typeLabel(r.contract_type)} · v{r.version} · {statusLabel(r.status)}</div>
                </Link>
              ))}
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

function Card({ title, icon, children }) {
  return (
    <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-5">
      <h3 className="text-sm font-semibold text-p900 mb-4 flex items-center gap-1.5">
        <span className="text-p400">{icon}</span>{title}
      </h3>
      <div className="space-y-3">{children}</div>
    </div>
  )
}

function Field({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="text-g500 shrink-0">{label}</span>
      <span className="text-p900 font-medium text-right truncate">{value || <span className="text-g400 font-normal">—</span>}</span>
    </div>
  )
}

function Banner({ kind, children }) {
  const cls = kind === 'warn'
    ? 'bg-amber-50 text-amber-800 border-amber-200'
    : 'bg-rose-50 text-rose-700 border-rose-200'
  return (
    <div className={`flex items-center gap-2 text-sm px-3.5 py-2.5 rounded-lg border mb-5 ${cls}`}>
      <AlertCircle size={14} />{children}
    </div>
  )
}
