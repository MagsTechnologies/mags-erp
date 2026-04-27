import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Save, Trash2, AlertCircle, CheckCircle2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import RoleGuard from '../../components/auth/RoleGuard'
import {
  ENTITIES, DIVISIONS, EMPLOYMENT_TYPES, WORK_LOCATIONS, ROLES, STATUSES,
} from '../../lib/hrConstants'

const EMPTY = {
  first_name: '', last_name: '', full_name_ar: '',
  email: '', personal_email: '', phone: '',
  job_title: '', job_title_ar: '',
  entity: 'mags', division: '', role: 'employee',
  employment_type: 'full_time', work_location: 'office_amman',
  status: 'onboarding', hire_date: '', probation_end_date: '',
  manager_id: '', photo_url: '',
  nationality: '', national_id: '',
  bank_name: '', iban: '',
  emergency_contact_name: '', emergency_contact_phone: '',
}

function todayISO() { return new Date().toISOString().slice(0, 10) }

export default function EmployeeFormPage() {
  return (
    <RoleGuard roles={['admin']}>
      <FormInner />
    </RoleGuard>
  )
}

function FormInner() {
  const { id } = useParams()
  const navigate = useNavigate()
  const isEdit = !!id

  const [form, setForm] = useState({ ...EMPTY, hire_date: todayISO() })
  const [managers, setManagers] = useState([])
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState(null)
  const [ok, setOk] = useState(null)

  useEffect(() => {
    if (isEdit) loadEmployee()
    loadManagers()
  }, [id])

  async function loadEmployee() {
    setLoading(true)
    try {
      const { data, error } = await supabase.from('employees').select('*').eq('id', id).single()
      if (error) throw error
      setForm({
        ...EMPTY,
        ...data,
        manager_id:        data.manager_id        || '',
        division:          data.division          || '',
        hire_date:         data.hire_date         || '',
        probation_end_date:data.probation_end_date|| '',
      })
    } catch (e) {
      setErr(e.message || 'Could not load employee')
    } finally {
      setLoading(false)
    }
  }

  async function loadManagers() {
    const { data } = await supabase
      .from('employees')
      .select('id, first_name, last_name, job_title')
      .in('role', ['admin','manager'])
      .eq('status', 'active')
      .order('first_name')
    setManagers(data || [])
  }

  function set(field, value) {
    setForm(f => ({ ...f, [field]: value }))
  }

  function validate() {
    if (!form.first_name?.trim()) return 'First name is required.'
    if (!form.last_name?.trim())  return 'Last name is required.'
    if (!form.email?.trim())      return 'Work email is required.'
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return 'Work email looks invalid.'
    if (!form.entity)             return 'Entity is required.'
    if (!form.role)               return 'Role is required.'
    return null
  }

  async function save(e) {
    e?.preventDefault()
    const v = validate(); if (v) { setErr(v); setOk(null); return }
    setSaving(true); setErr(null); setOk(null)

    // Strip empty strings for nullable enum / FK columns; the CHECK
    // constraints reject '' but accept NULL.
    const payload = { ...form }
    ;['division','manager_id','probation_end_date','hire_date','work_location','employment_type'].forEach(k => {
      if (payload[k] === '') payload[k] = null
    })

    try {
      if (isEdit) {
        const { error } = await supabase.from('employees').update(payload).eq('id', id)
        if (error) throw error
        setOk('Saved.')
      } else {
        const { data, error } = await supabase.from('employees').insert(payload).select('id').single()
        if (error) throw error
        setOk('Created.')
        navigate(`/hr/directory/${data.id}`, { replace: true })
        return
      }
    } catch (e) {
      setErr(e.message || 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  async function destroy() {
    if (!isEdit) return
    if (!confirm('Delete this employee record? This cannot be undone.')) return
    setSaving(true); setErr(null)
    try {
      const { error } = await supabase.from('employees').delete().eq('id', id)
      if (error) throw error
      navigate('/hr/directory', { replace: true })
    } catch (e) {
      setErr(e.message || 'Delete failed')
      setSaving(false)
    }
  }

  if (loading) return <div className="text-center text-sm text-g400 py-20">Loading…</div>

  return (
    <form onSubmit={save} className="w-full max-w-4xl">
      <button
        type="button"
        onClick={() => navigate(isEdit ? `/hr/directory/${id}` : '/hr/directory')}
        className="text-sm text-g600 hover:text-p700 transition cursor-pointer mb-4 flex items-center gap-1.5"
      >
        <ArrowLeft size={14} /> {isEdit ? 'Back to profile' : 'Back to directory'}
      </button>

      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight">
            {isEdit ? 'Edit employee' : 'Add employee'}
          </h1>
          <p className="text-sm text-g600 mt-1">
            {isEdit
              ? 'Update profile, role, employment terms or contact details.'
              : 'Onboarding workflow + required documents will be auto-generated on save.'}
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          {isEdit && (
            <button type="button" onClick={destroy} disabled={saving}
              className="px-4 py-2 border-[1.5px] border-rose-200 bg-white text-rose-700 rounded-xl text-sm font-medium hover:bg-rose-50 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
              <Trash2 size={14} /> Delete
            </button>
          )}
          <button type="submit" disabled={saving}
            className="px-5 py-2 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
            <Save size={14} /> {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      {err && <Banner kind="error" icon={<AlertCircle size={14} />}>{err}</Banner>}
      {ok  && <Banner kind="ok"    icon={<CheckCircle2 size={14} />}>{ok}</Banner>}

      <Section title="Identity">
        <Grid cols={2}>
          <Input label="First name *"          value={form.first_name}      onChange={v => set('first_name', v)} />
          <Input label="Last name *"           value={form.last_name}       onChange={v => set('last_name', v)} />
          <Input label="Full name (Arabic)"    value={form.full_name_ar}    onChange={v => set('full_name_ar', v)} dir="rtl" />
          <Input label="Photo URL"             value={form.photo_url}       onChange={v => set('photo_url', v)} placeholder="https://…" />
        </Grid>
      </Section>

      <Section title="Contact">
        <Grid cols={2}>
          <Input label="Work email *"     type="email" value={form.email}          onChange={v => set('email', v)} />
          <Input label="Personal email"   type="email" value={form.personal_email} onChange={v => set('personal_email', v)} />
          <Input label="Phone"                        value={form.phone}          onChange={v => set('phone', v)} />
          <Select label="Work location"   value={form.work_location} onChange={v => set('work_location', v)} options={WORK_LOCATIONS} blank />
        </Grid>
      </Section>

      <Section title="Employment">
        <Grid cols={3}>
          <Input  label="Job title (EN)"      value={form.job_title}     onChange={v => set('job_title', v)} />
          <Input  label="Job title (AR)"      value={form.job_title_ar}  onChange={v => set('job_title_ar', v)} dir="rtl" />
          <Select label="Entity *"            value={form.entity}        onChange={v => set('entity', v)} options={ENTITIES} />
          <Select label="Division"            value={form.division}      onChange={v => set('division', v)} options={DIVISIONS} blank />
          <Select label="Employment type"     value={form.employment_type} onChange={v => set('employment_type', v)} options={EMPLOYMENT_TYPES} />
          <Select label="Role *"              value={form.role}          onChange={v => set('role', v)} options={ROLES} />
          <Input  label="Hire date"           type="date" value={form.hire_date}          onChange={v => set('hire_date', v)} />
          <Input  label="Probation end date"  type="date" value={form.probation_end_date} onChange={v => set('probation_end_date', v)} />
          <Select label="Status"              value={form.status} onChange={v => set('status', v)} options={STATUSES} />
          <SelectManager label="Reports to" value={form.manager_id} onChange={v => set('manager_id', v)} options={managers} excludeId={id} />
        </Grid>
      </Section>

      <Section title="Identity & Banking">
        <Grid cols={2}>
          <Input label="Nationality"  value={form.nationality} onChange={v => set('nationality', v)} placeholder="e.g. Jordanian" />
          <Input label="National ID"  value={form.national_id} onChange={v => set('national_id', v)} />
          <Input label="Bank name"    value={form.bank_name}   onChange={v => set('bank_name', v)} />
          <Input label="IBAN"         value={form.iban}        onChange={v => set('iban', v)} mono />
        </Grid>
      </Section>

      <Section title="Emergency Contact">
        <Grid cols={2}>
          <Input label="Contact name"  value={form.emergency_contact_name}  onChange={v => set('emergency_contact_name', v)} />
          <Input label="Contact phone" value={form.emergency_contact_phone} onChange={v => set('emergency_contact_phone', v)} />
        </Grid>
      </Section>

      <div className="flex justify-end gap-2 mt-6">
        <button type="button" onClick={() => navigate(isEdit ? `/hr/directory/${id}` : '/hr/directory')}
          className="px-4 py-2 border-[1.5px] border-g200 bg-white text-g700 rounded-xl text-sm font-medium hover:border-p400 transition cursor-pointer">
          Cancel
        </button>
        <button type="submit" disabled={saving}
          className="px-5 py-2 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
          <Save size={14} /> {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  )
}

function Section({ title, children }) {
  return (
    <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6 mb-5">
      <h3 className="text-sm font-semibold text-p900 mb-4 uppercase tracking-wider text-[12px]">{title}</h3>
      {children}
    </div>
  )
}

function Grid({ cols = 2, children }) {
  const cls = cols === 3 ? 'grid grid-cols-3 gap-4' : 'grid grid-cols-2 gap-4'
  return <div className={cls}>{children}</div>
}

function Input({ label, value, onChange, type = 'text', placeholder, dir, mono }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-g600 mb-1.5">{label}</span>
      <input
        type={type}
        value={value ?? ''}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        dir={dir}
        className={`w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white text-p900 outline-none focus:border-p500 focus:ring-3 focus:ring-p600/10 placeholder:text-g400 ${mono ? 'font-mono text-xs' : ''}`}
      />
    </label>
  )
}

function Select({ label, value, onChange, options, blank }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-g600 mb-1.5">{label}</span>
      <select
        value={value ?? ''}
        onChange={e => onChange(e.target.value)}
        className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white text-p900 outline-none focus:border-p500 focus:ring-3 focus:ring-p600/10 cursor-pointer"
      >
        {blank && <option value="">—</option>}
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  )
}

function SelectManager({ label, value, onChange, options, excludeId }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-g600 mb-1.5">{label}</span>
      <select
        value={value ?? ''}
        onChange={e => onChange(e.target.value)}
        className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white text-p900 outline-none focus:border-p500 focus:ring-3 focus:ring-p600/10 cursor-pointer"
      >
        <option value="">—</option>
        {options.filter(o => o.id !== excludeId).map(o => (
          <option key={o.id} value={o.id}>
            {`${o.first_name || ''} ${o.last_name || ''}`.trim()}{o.job_title ? ` · ${o.job_title}` : ''}
          </option>
        ))}
      </select>
    </label>
  )
}

function Banner({ kind, icon, children }) {
  const cls = kind === 'error'
    ? 'bg-rose-50 text-rose-700 border-rose-200'
    : 'bg-green-50 text-green-700 border-green-200'
  return (
    <div className={`flex items-center gap-2 text-sm px-3.5 py-2.5 rounded-lg border mb-5 ${cls}`}>
      {icon}{children}
    </div>
  )
}
