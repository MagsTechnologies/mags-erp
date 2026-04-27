import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft, AlertCircle, AlertTriangle, ShieldAlert, Save, Loader2,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'
import { ENTITIES } from '../../lib/hrConstants'
import {
  ISSUE_TYPES, ISSUE_PRIORITIES, CONFIDENTIALITY_LEVELS,
  COMPLIANCE_REGULATED_ENTITIES,
} from '../../lib/issueConstants'

const EMPTY = {
  issue_type: 'complaint',
  subject: '',
  description: '',
  employee_id: '',
  entity: '',
  priority: 'medium',
  confidentiality_level: 'standard',
  assigned_to: '',
}

export default function IssueFormPage() {
  const navigate = useNavigate()
  const myEmployeeId = useAuthStore(s => s.profile?.id)
  const myEntity     = useAuthStore(s => s.profile?.entity)
  const myRole       = useAuthStore(s => s.profile?.role) || 'employee'
  const isStaff      = myRole === 'admin' || myRole === 'manager'

  const [form, setForm] = useState({ ...EMPTY, entity: myEntity || '' })
  const [employees, setEmployees] = useState([])
  const [staff, setStaff] = useState([])
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState(null)

  useEffect(() => {
    if (isStaff) {
      supabase.from('employees')
        .select('id, first_name, last_name, job_title, entity, role')
        .order('first_name')
        .then(({ data }) => {
          setEmployees(data || [])
          setStaff((data || []).filter(e => e.role === 'admin' || e.role === 'manager'))
        })
    }
  }, [isStaff])

  function set(field, value) { setForm(f => ({ ...f, [field]: value })) }

  function validate() {
    if (!form.issue_type)        return 'Issue type is required.'
    if (!form.subject?.trim())   return 'Subject is required.'
    if (!form.description?.trim()) return 'Please describe the issue.'
    return null
  }

  // Will the auto-flag trigger fire on this submission?
  const willAutoFlag =
    form.issue_type === 'compliance_violation'
    && COMPLIANCE_REGULATED_ENTITIES.includes(form.entity)

  async function submit(e) {
    e?.preventDefault()
    const v = validate(); if (v) { setErr(v); return }
    setSaving(true); setErr(null)
    try {
      const payload = {
        issue_type: form.issue_type,
        subject: form.subject.trim(),
        description: form.description.trim(),
        reported_by: myEmployeeId,
        employee_id: form.employee_id || null,
        entity: form.entity || null,
        priority: form.priority,
        confidentiality_level: form.confidentiality_level,
        assigned_to: form.assigned_to || null,
        status: 'open',
      }
      // Trigger fn_issues_compliance_autoflag will override priority/confidentiality
      // server-side if applicable — that's by design.
      const { data, error } = await supabase.from('issues').insert(payload).select('id').single()
      if (error) throw error
      navigate(`/hr/issues/${data.id}`, { replace: true })
    } catch (e) {
      setErr(e.message || 'Could not submit issue')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="w-full max-w-3xl">
      <button type="button" onClick={() => navigate('/hr/issues')}
        className="text-sm text-g600 hover:text-p700 transition cursor-pointer mb-4 flex items-center gap-1.5">
        <ArrowLeft size={14} /> Back to issues
      </button>

      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-p900 tracking-tight flex items-center gap-2">
          <AlertTriangle size={22} className="text-p400" /> Report an issue
        </h1>
        <p className="text-sm text-g600 mt-1">
          Flag a concern, complaint, or violation. Confidentiality and priority can be adjusted by HR after triage.
        </p>
      </div>

      {err && (
        <div className="bg-rose-50 text-rose-700 border border-rose-200 px-3.5 py-2.5 rounded-lg text-sm mb-5 flex items-center gap-2">
          <AlertCircle size={14} />{err}
        </div>
      )}

      {willAutoFlag && (
        <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 mb-5 flex items-start gap-3">
          <ShieldAlert size={20} className="text-rose-700 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-rose-900">Compliance auto-flag will apply</h3>
            <p className="text-xs text-rose-800 mt-0.5">
              Compliance violations in regulated entities are automatically escalated to <strong>critical priority</strong>
              {' '}and <strong>restricted confidentiality</strong> on submission. Visibility will be admin-only.
            </p>
          </div>
        </div>
      )}

      <Section title="Classification">
        <Grid>
          <SelectField label="Issue type *" value={form.issue_type} onChange={v => set('issue_type', v)} options={ISSUE_TYPES} />
          <SelectField label="Entity"       value={form.entity}     onChange={v => set('entity', v)}     options={ENTITIES} blank />
          <SelectField label="Priority"     value={form.priority}   onChange={v => set('priority', v)}   options={ISSUE_PRIORITIES}
            disabled={willAutoFlag} hint={willAutoFlag ? 'Will be set to critical automatically' : ''} />
          <SelectField label="Confidentiality" value={form.confidentiality_level} onChange={v => set('confidentiality_level', v)} options={CONFIDENTIALITY_LEVELS}
            disabled={willAutoFlag} hint={willAutoFlag ? 'Will be set to restricted automatically' : ''} />
        </Grid>
      </Section>

      <Section title="Subject & description">
        <InputField label="Subject *" value={form.subject} onChange={v => set('subject', v)} placeholder="One-line summary" />
        <TextareaField label="Description *" value={form.description} onChange={v => set('description', v)} rows={6}
          placeholder="What happened? When? Who was involved? Include relevant facts and context." />
      </Section>

      {isStaff && (
        <Section title="Targeting (optional)">
          <Grid>
            <Field label="Affected employee">
              <select value={form.employee_id} onChange={e => set('employee_id', e.target.value)}
                className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white outline-none cursor-pointer focus:border-p500 focus:ring-3 focus:ring-p600/10">
                <option value="">— None / Not employee-specific —</option>
                {employees.map(e => (
                  <option key={e.id} value={e.id}>
                    {`${e.first_name || ''} ${e.last_name || ''}`.trim()}{e.job_title ? ` · ${e.job_title}` : ''}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Assign to">
              <select value={form.assigned_to} onChange={e => set('assigned_to', e.target.value)}
                className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white outline-none cursor-pointer focus:border-p500 focus:ring-3 focus:ring-p600/10">
                <option value="">— Unassigned —</option>
                {staff.map(e => (
                  <option key={e.id} value={e.id}>
                    {`${e.first_name || ''} ${e.last_name || ''}`.trim()}{e.job_title ? ` · ${e.job_title}` : ''}
                  </option>
                ))}
              </select>
            </Field>
          </Grid>
        </Section>
      )}

      <div className="flex justify-end gap-2 mt-6">
        <button type="button" onClick={() => navigate('/hr/issues')}
          className="px-4 py-2 border-[1.5px] border-g200 bg-white text-g700 rounded-xl text-sm font-medium hover:border-p400 transition cursor-pointer">
          Cancel
        </button>
        <button type="submit" disabled={saving}
          className="px-5 py-2 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Submit issue
        </button>
      </div>
    </form>
  )
}

function Section({ title, children }) {
  return (
    <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6 mb-5">
      <h3 className="text-sm font-semibold text-p900 mb-4 uppercase tracking-wider text-[12px]">{title}</h3>
      <div className="space-y-4">{children}</div>
    </div>
  )
}

function Grid({ children }) { return <div className="grid grid-cols-2 gap-4">{children}</div> }

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-g600 mb-1.5">{label}</span>
      {children}
    </label>
  )
}

function InputField({ label, value, onChange, placeholder }) {
  return (
    <Field label={label}>
      <input value={value ?? ''} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white focus:border-p500 focus:ring-3 focus:ring-p600/10 outline-none placeholder:text-g400" />
    </Field>
  )
}

function TextareaField({ label, value, onChange, placeholder, rows = 3 }) {
  return (
    <Field label={label}>
      <textarea rows={rows} value={value ?? ''} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white focus:border-p500 focus:ring-3 focus:ring-p600/10 outline-none resize-y placeholder:text-g400" />
    </Field>
  )
}

function SelectField({ label, value, onChange, options, blank, disabled, hint }) {
  return (
    <Field label={label}>
      <select value={value ?? ''} onChange={e => onChange(e.target.value)} disabled={disabled}
        className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white outline-none cursor-pointer focus:border-p500 focus:ring-3 focus:ring-p600/10 disabled:bg-g50 disabled:cursor-not-allowed">
        {blank && <option value="">—</option>}
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {hint && <div className="text-[11px] text-rose-600 mt-1">{hint}</div>}
    </Field>
  )
}
