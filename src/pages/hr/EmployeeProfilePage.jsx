import { useEffect, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import {
  ArrowLeft, Edit3, Mail, Phone, MapPin, Calendar, Building2,
  IdCard, Banknote, Globe2, Briefcase, AlertCircle, FileText, User as UserIcon,
  FileSignature, Plus, LogOut, Loader2, Sparkles,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { Show } from '../../components/auth/RoleGuard'
import {
  ENTITIES, DIVISIONS, EMPLOYMENT_TYPES, WORK_LOCATIONS, STATUSES,
  ENTITY_COLORS, labelFor,
} from '../../lib/hrConstants'
import { statusBadgeCls as contractStatusCls, statusLabel as contractStatusLabel, typeLabel as contractTypeLabel } from '../../lib/contractConstants'

function fmtDate(d) {
  if (!d) return '—'
  const dt = new Date(d)
  if (isNaN(dt)) return d
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function tenure(hireDate) {
  if (!hireDate) return '—'
  const start = new Date(hireDate)
  const now = new Date()
  let years = now.getFullYear() - start.getFullYear()
  let months = now.getMonth() - start.getMonth()
  if (months < 0) { years--; months += 12 }
  if (years === 0 && months === 0) return 'New'
  return `${years > 0 ? `${years}y ` : ''}${months}m`
}

export default function EmployeeProfilePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [emp, setEmp] = useState(null)
  const [manager, setManager] = useState(null)
  const [reports, setReports] = useState([])
  const [docs, setDocs] = useState([])
  const [contracts, setContracts] = useState([])
  const [clearance, setClearance] = useState(null)
  const [onboarding, setOnboarding] = useState(null)
  const [onboardingProgress, setOnboardingProgress] = useState({ done: 0, total: 0 })
  const [initiating, setInitiating] = useState(false)
  const [initiatingOnb, setInitiatingOnb] = useState(false)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState(null)

  useEffect(() => { load() }, [id])

  async function load() {
    setLoading(true); setErr(null)
    try {
      const { data, error } = await supabase
        .from('employees')
        .select('*')
        .eq('id', id)
        .single()
      if (error) throw error
      setEmp(data)

      const tasks = []
      if (data.manager_id) {
        tasks.push(
          supabase.from('employees')
            .select('id, first_name, last_name, job_title')
            .eq('id', data.manager_id).single()
            .then(({ data }) => setManager(data))
        )
      } else { setManager(null) }

      tasks.push(
        supabase.from('employees')
          .select('id, first_name, last_name, job_title')
          .eq('manager_id', id)
          .then(({ data }) => setReports(data || []))
      )

      tasks.push(
        supabase.from('employee_documents')
          .select('id, document_name, document_type, status, signed_date, expiry_date')
          .eq('employee_id', id)
          .order('created_at', { ascending: false })
          .limit(10)
          .then(({ data }) => setDocs(data || []))
      )

      tasks.push(
        supabase.from('contracts')
          .select('id, contract_type, title, start_date, end_date, status, version, currency, salary')
          .eq('employee_id', id)
          .order('created_at', { ascending: false })
          .then(({ data }) => setContracts(data || []))
      )

      tasks.push(
        supabase.from('clearances')
          .select('id, status, initiated_date, last_working_date, completed_date')
          .eq('employee_id', id)
          .maybeSingle()
          .then(({ data }) => setClearance(data || null))
      )

      tasks.push(
        supabase.from('onboardings')
          .select('id, status, start_date, target_completion_date, completed_date')
          .eq('employee_id', id)
          .maybeSingle()
          .then(async ({ data }) => {
            setOnboarding(data || null)
            if (data?.id) {
              const { data: its } = await supabase
                .from('onboarding_items')
                .select('status')
                .eq('onboarding_id', data.id)
              const total = (its || []).length
              const done  = (its || []).filter(i => i.status !== 'pending').length
              setOnboardingProgress({ done, total })
            } else {
              setOnboardingProgress({ done: 0, total: 0 })
            }
          })
      )

      await Promise.all(tasks)
    } catch (e) {
      console.error('profile load failed', e)
      setErr(e.message || 'Could not load this profile (RLS may be blocking).')
      setEmp(null)
    } finally {
      setLoading(false)
    }
  }

  async function initiateOnboarding() {
    if (onboarding) { navigate(`/hr/onboardings/${onboarding.id}`); return }
    if (!confirm(`Initiate onboarding for ${emp.first_name} ${emp.last_name}?`)) return
    setInitiatingOnb(true)
    try {
      const startDate = emp.hire_date || new Date().toISOString().slice(0, 10)
      const target    = new Date(new Date(startDate).getTime() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      const { data: o, error: e1 } = await supabase
        .from('onboardings')
        .insert({
          employee_id: id,
          start_date: startDate,
          target_completion_date: target,
          status: 'in_progress',
        })
        .select('id').single()
      if (e1) throw e1

      const { data: tpls, error: e2 } = await supabase
        .from('onboarding_templates')
        .select('id, category, item_name, sort_order, applies_to_entities, applies_to_divisions')
      if (e2) throw e2

      const items = (tpls || [])
        .filter(t => (!t.applies_to_entities  || t.applies_to_entities.includes(emp.entity)))
        .filter(t => (!t.applies_to_divisions || (emp.division && t.applies_to_divisions.includes(emp.division))))
        .map(t => ({
          onboarding_id: o.id,
          template_id: t.id,
          category: t.category,
          item_name: t.item_name,
          sort_order: t.sort_order ?? 0,
        }))
      if (items.length > 0) {
        const { error: e3 } = await supabase.from('onboarding_items').insert(items)
        if (e3) throw e3
      }
      navigate(`/hr/onboardings/${o.id}`)
    } catch (e) {
      alert('Failed: ' + e.message)
      setInitiatingOnb(false)
    }
  }

  async function initiateClearance() {
    if (clearance) { navigate(`/hr/clearances/${clearance.id}`); return }
    if (!confirm(`Initiate offboarding clearance for ${emp.first_name} ${emp.last_name}? This will create a checklist of IT, Finance, HR and Compliance items based on the active clearance templates.`)) return
    setInitiating(true)
    try {
      const { data: c, error: e1 } = await supabase
        .from('clearances')
        .insert({
          employee_id: id,
          initiated_date: new Date().toISOString(),
          last_working_date: new Date().toISOString().slice(0, 10),
          status: 'in_progress',
        })
        .select('id').single()
      if (e1) throw e1

      const { data: tpls, error: e2 } = await supabase
        .from('clearance_templates')
        .select('id, category, item_name, sort_order, applies_to_entities')
      if (e2) throw e2

      const items = (tpls || [])
        .filter(t => !t.applies_to_entities || t.applies_to_entities.includes(emp.entity))
        .map(t => ({
          clearance_id: c.id,
          template_id: t.id,
          category: t.category,
          item_name: t.item_name,
          sort_order: t.sort_order ?? 0,
        }))
      if (items.length > 0) {
        const { error: e3 } = await supabase.from('clearance_items').insert(items)
        if (e3) throw e3
      }
      navigate(`/hr/clearances/${c.id}`)
    } catch (e) {
      alert('Failed: ' + e.message)
      setInitiating(false)
    }
  }

  if (loading) {
    return <div className="text-center text-sm text-g400 py-20">Loading profile…</div>
  }

  if (err || !emp) {
    return (
      <div className="max-w-md mx-auto bg-white border-[1.5px] border-g100 rounded-2xl p-8 text-center mt-12">
        <AlertCircle size={28} className="text-rose-500 mx-auto mb-3" />
        <h2 className="text-base font-semibold text-p900 mb-1">Profile unavailable</h2>
        <p className="text-sm text-g600 mb-5">{err || 'No record found.'}</p>
        <button onClick={() => navigate('/hr/directory')} className="px-4 py-2 bg-p600 text-white rounded-lg text-sm font-medium hover:bg-p700">
          Back to directory
        </button>
      </div>
    )
  }

  const fullName = `${emp.first_name || ''} ${emp.last_name || ''}`.trim() || '—'
  const initials = ((emp.first_name?.[0] || '') + (emp.last_name?.[0] || '')).toUpperCase() || '??'
  const statusMeta = STATUSES.find(s => s.value === emp.status) || { label: emp.status, cls: 'bg-g50 text-g600 border-g200' }
  const entityCls  = ENTITY_COLORS[emp.entity] || 'bg-g50 text-g600 border-g200'

  return (
    <div className="w-full">
      {/* Top nav */}
      <button
        onClick={() => navigate('/hr/directory')}
        className="text-sm text-g600 hover:text-p700 transition cursor-pointer mb-4 flex items-center gap-1.5"
      >
        <ArrowLeft size={14} /> Back to directory
      </button>

      {/* Hero card */}
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-7 mb-6 flex items-start justify-between gap-6">
        <div className="flex items-start gap-5">
          {emp.photo_url
            ? <img src={emp.photo_url} alt={fullName} className="w-20 h-20 rounded-full object-cover border-2 border-p100" />
            : <div className="w-20 h-20 rounded-full bg-p600 text-white flex items-center justify-center text-2xl font-semibold">{initials}</div>}
          <div>
            <h1 className="text-2xl font-semibold text-p900 tracking-tight">{fullName}</h1>
            {emp.full_name_ar && <div className="text-sm text-g500 mt-0.5" dir="rtl">{emp.full_name_ar}</div>}
            <div className="text-base text-g700 mt-1">{emp.job_title || '—'}</div>
            <div className="flex flex-wrap gap-1.5 mt-3">
              <span className={`text-[11px] px-2 py-0.5 rounded-md font-medium border ${entityCls}`}>{labelFor(ENTITIES, emp.entity)}</span>
              {emp.division && <span className="text-[11px] px-2 py-0.5 rounded-md font-medium border bg-g50 text-g700 border-g200">{labelFor(DIVISIONS, emp.division)}</span>}
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${statusMeta.cls}`}>{statusMeta.label}</span>
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${
                emp.role === 'admin' ? 'bg-p100 text-p700 border-p200' :
                emp.role === 'manager' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                         'bg-g50 text-g600 border-g200'
              }`}>{emp.role || 'employee'}</span>
            </div>
          </div>
        </div>

        <Show when={['admin']}>
          <button
            onClick={() => navigate(`/hr/directory/${emp.id}/edit`)}
            className="px-4 py-2 border-[1.5px] border-g200 bg-white text-g700 rounded-xl text-sm font-medium hover:border-p400 hover:text-p700 transition cursor-pointer flex items-center gap-1.5 shrink-0"
          >
            <Edit3 size={14} /> Edit
          </button>
        </Show>
      </div>

      {/* 2-column grid */}
      <div className="grid grid-cols-3 gap-6">
        {/* Left column: Contact + Employment + Bank */}
        <div className="col-span-2 space-y-6">
          <Card title="Contact" icon={<Mail size={16} />}>
            <Field label="Work email" icon={<Mail size={13} />} value={emp.email} />
            <Field label="Personal email" icon={<Mail size={13} />} value={emp.personal_email} />
            <Field label="Phone" icon={<Phone size={13} />} value={emp.phone} />
            <Field label="Work location" icon={<MapPin size={13} />} value={labelFor(WORK_LOCATIONS, emp.work_location)} />
          </Card>

          <Card title="Employment" icon={<Briefcase size={16} />}>
            <Field label="Hire date" icon={<Calendar size={13} />} value={fmtDate(emp.hire_date)} />
            <Field label="Tenure" icon={<Calendar size={13} />} value={tenure(emp.hire_date)} />
            <Field label="Probation ends" icon={<Calendar size={13} />} value={fmtDate(emp.probation_end_date)} />
            <Field label="Employment type" icon={<IdCard size={13} />} value={labelFor(EMPLOYMENT_TYPES, emp.employment_type)} />
            <Field label="Manager" icon={<UserIcon size={13} />} value={
              manager
                ? <Link to={`/hr/directory/${manager.id}`} className="text-p600 hover:text-p700 hover:underline">
                    {`${manager.first_name || ''} ${manager.last_name || ''}`.trim()}
                  </Link>
                : '—'
            }/>
          </Card>

          <Show when={['admin']}>
            <Card title="Identity & Banking" icon={<Banknote size={16} />}>
              <Field label="Nationality" icon={<Globe2 size={13} />} value={emp.nationality} />
              <Field label="National ID" icon={<IdCard size={13} />} value={emp.national_id} />
              <Field label="Bank" icon={<Building2 size={13} />} value={emp.bank_name} />
              <Field label="IBAN" icon={<Banknote size={13} />} value={emp.iban} mono />
            </Card>

            <Card title="Emergency Contact" icon={<AlertCircle size={16} />}>
              <Field label="Name" value={emp.emergency_contact_name} />
              <Field label="Phone" icon={<Phone size={13} />} value={emp.emergency_contact_phone} />
            </Card>
          </Show>
        </div>

        {/* Right column: Onboarding + Clearance + Contracts + Reports + Documents */}
        <div className="space-y-6">
          <Show when={['admin','manager']}>
            {onboarding ? (
              <div className={`rounded-2xl border-[1.5px] p-5 ${
                onboarding.status === 'completed' ? 'bg-green-50 border-green-200' :
                onboarding.status === 'cancelled' ? 'bg-g50 border-g200' :
                                                    'bg-p50 border-p200'
              }`}>
                <h3 className={`text-sm font-semibold mb-2 flex items-center gap-1.5 ${
                  onboarding.status === 'completed' ? 'text-green-800' :
                  onboarding.status === 'cancelled' ? 'text-g700' :
                                                      'text-p800'
                }`}>
                  <Sparkles size={16} /> Onboarding {onboarding.status === 'in_progress' ? 'in progress' : onboarding.status}
                </h3>
                {onboardingProgress.total > 0 && (
                  <>
                    <div className="flex justify-between items-center text-xs mb-1.5">
                      <span className="opacity-80">Progress</span>
                      <span className="tabular-nums font-medium">{onboardingProgress.done}/{onboardingProgress.total}</span>
                    </div>
                    <div className="h-1.5 bg-white rounded-full overflow-hidden mb-3">
                      <div
                        className={`h-full rounded-full transition-all ${
                          onboardingProgress.done === onboardingProgress.total ? 'bg-green-500' :
                          onboardingProgress.done >= onboardingProgress.total / 2 ? 'bg-p500' : 'bg-amber-500'
                        }`}
                        style={{ width: `${(onboardingProgress.done / onboardingProgress.total) * 100}%` }}
                      />
                    </div>
                  </>
                )}
                <Link to={`/hr/onboardings/${onboarding.id}`}
                  className="inline-block text-xs font-medium underline hover:no-underline cursor-pointer">
                  Open checklist →
                </Link>
              </div>
            ) : (
              <Show when={['admin']}>
                <Card title="Onboarding" icon={<Sparkles size={16} />}>
                  <p className="text-xs text-g600 mb-3">No onboarding has been initiated yet.</p>
                  <button onClick={initiateOnboarding} disabled={initiatingOnb}
                    className="px-3 py-1.5 bg-p600 text-white rounded-lg text-xs font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
                    {initiatingOnb ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                    Initiate onboarding
                  </button>
                </Card>
              </Show>
            )}
          </Show>

          <Show when={['admin','manager']}>
            {clearance ? (
              <div className={`rounded-2xl border-[1.5px] p-5 ${
                clearance.status === 'completed' ? 'bg-green-50 border-green-200' :
                clearance.status === 'cancelled' ? 'bg-g50 border-g200' :
                                                    'bg-amber-50 border-amber-200'
              }`}>
                <h3 className={`text-sm font-semibold mb-2 flex items-center gap-1.5 ${
                  clearance.status === 'completed' ? 'text-green-800' :
                  clearance.status === 'cancelled' ? 'text-g700' :
                                                      'text-amber-800'
                }`}>
                  <LogOut size={16} /> Clearance {clearance.status === 'in_progress' ? 'in progress' : clearance.status}
                </h3>
                <p className="text-xs mb-3 opacity-80">
                  Initiated {clearance.initiated_date ? new Date(clearance.initiated_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                </p>
                <Link to={`/hr/clearances/${clearance.id}`}
                  className="inline-block text-xs font-medium underline hover:no-underline cursor-pointer">
                  Open checklist →
                </Link>
              </div>
            ) : (emp.status === 'resigned' || emp.status === 'terminated') ? (
              <Card title="Clearance" icon={<LogOut size={16} />}>
                <p className="text-xs text-g600 mb-3">No clearance has been initiated yet, even though this employee is {emp.status}.</p>
                <Show when={['admin']}>
                  <button onClick={initiateClearance} disabled={initiating}
                    className="px-3 py-1.5 bg-p600 text-white rounded-lg text-xs font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
                    {initiating ? <Loader2 size={12} className="animate-spin" /> : <LogOut size={12} />}
                    Initiate clearance
                  </button>
                </Show>
              </Card>
            ) : (
              <Show when={['admin']}>
                <Card title="Offboarding" icon={<LogOut size={16} />}>
                  <p className="text-xs text-g600 mb-3">Initiate clearance early to begin handover before resignation date.</p>
                  <button onClick={initiateClearance} disabled={initiating}
                    className="px-3 py-1.5 border border-g200 bg-white text-g700 rounded-lg text-xs font-medium hover:border-p400 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
                    {initiating ? <Loader2 size={12} className="animate-spin" /> : <LogOut size={12} />}
                    Start clearance
                  </button>
                </Card>
              </Show>
            )}
          </Show>

          <Card title={`Contracts (${contracts.length})`} icon={<FileSignature size={16} />}>
            <Show when={['admin']}>
              <Link
                to={`/hr/contracts/new?employee=${emp.id}`}
                className="text-xs text-p600 hover:text-p700 cursor-pointer flex items-center gap-1 mb-2"
              >
                <Plus size={12} /> New contract
              </Link>
            </Show>
            {contracts.length === 0
              ? <div className="text-xs text-g400 italic">No contracts on file.</div>
              : <ul className="space-y-1.5">
                  {contracts.map(c => (
                    <li key={c.id}>
                      <Link to={`/hr/contracts/${c.id}`} className="block px-2 py-1.5 rounded-lg hover:bg-p50 transition">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-p900 font-medium truncate flex-1">{c.title || contractTypeLabel(c.contract_type)}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium shrink-0 ml-2 ${contractStatusCls(c.status)}`}>
                            {contractStatusLabel(c.status)}
                          </span>
                        </div>
                        <div className="text-[11px] text-g500">
                          v{c.version} · {fmtDate(c.start_date)}{c.end_date ? ` → ${fmtDate(c.end_date)}` : ''}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>}
          </Card>

          <Card title={`Direct reports (${reports.length})`} icon={<UserIcon size={16} />}>
            {reports.length === 0
              ? <div className="text-xs text-g400 italic">None</div>
              : <ul className="space-y-1.5">
                  {reports.map(r => (
                    <li key={r.id}>
                      <Link to={`/hr/directory/${r.id}`} className="flex items-center justify-between text-sm hover:bg-p50 rounded-lg px-2 py-1.5 transition">
                        <span className="text-p900 font-medium truncate">{`${r.first_name || ''} ${r.last_name || ''}`.trim()}</span>
                        <span className="text-xs text-g500 truncate ml-2">{r.job_title || ''}</span>
                      </Link>
                    </li>
                  ))}
                </ul>}
          </Card>

          <Card title="Documents" icon={<FileText size={16} />}>
            {docs.length === 0
              ? <div className="text-xs text-g400 italic">No documents on file.</div>
              : <ul className="space-y-1.5">
                  {docs.map(d => (
                    <li key={d.id}>
                      <Link to={`/hr/documents/${d.id}`} className="flex items-center justify-between text-sm py-1.5 px-2 hover:bg-p50 rounded-lg transition">
                        <span className="text-p900 truncate flex-1 mr-2">{d.document_name}</span>
                        <DocStatus status={d.status} />
                      </Link>
                    </li>
                  ))}
                </ul>}
          </Card>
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

function Field({ label, value, icon, mono }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="text-g500 flex items-center gap-1.5 shrink-0">
        {icon && <span className="text-g400">{icon}</span>}{label}
      </span>
      <span className={`text-p900 font-medium text-right truncate ${mono ? 'font-mono text-xs' : ''}`}>
        {value || <span className="text-g400 font-normal">—</span>}
      </span>
    </div>
  )
}

function DocStatus({ status }) {
  const cfg = {
    not_sent: 'bg-g50 text-g500 border-g200',
    sent:     'bg-blue-50 text-blue-700 border-blue-200',
    viewed:   'bg-amber-50 text-amber-700 border-amber-200',
    signed:   'bg-green-50 text-green-700 border-green-200',
    expired:  'bg-rose-50 text-rose-700 border-rose-200',
    revoked:  'bg-g100 text-g600 border-g200',
  }[status] || 'bg-g50 text-g500 border-g200'
  return <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${cfg}`}>{status}</span>
}
