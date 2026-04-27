import { useEffect, useState, useRef } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Save, Trash2, Upload, FileText, AlertCircle, CheckCircle2, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import RoleGuard from '../../components/auth/RoleGuard'
import { ENTITIES } from '../../lib/hrConstants'
import {
  CONTRACT_TYPES, CONTRACT_STATUSES, CURRENCIES, GOVERNING_LAWS, ENTITY_DEFAULT_LAW,
} from '../../lib/contractConstants'

const EMPTY = {
  employee_id: '',
  contract_type: 'employment',
  entity: 'mags',
  title: '',
  start_date: new Date().toISOString().slice(0, 10),
  end_date: '',
  salary: '',
  currency: 'JOD',
  commission_structure: '',
  benefits: '',
  probation_days: 90,
  renewal_date: '',
  notice_period_days: 30,
  status: 'draft',
  governed_by: 'Jordanian Law',
  notes: '',
  parent_contract_id: '',
}

export default function ContractFormPage() {
  return (
    <RoleGuard roles={['admin']}>
      <FormInner />
    </RoleGuard>
  )
}

function FormInner() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const isEdit = !!id

  const [form, setForm] = useState({ ...EMPTY, employee_id: searchParams.get('employee') || '' })
  const [employees, setEmployees] = useState([])
  const [contractsForEmp, setContractsForEmp] = useState([])
  const [existingFileUrl, setExistingFileUrl] = useState(null)
  const [pendingFile, setPendingFile] = useState(null)
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState(null)
  const [ok, setOk] = useState(null)
  const fileRef = useRef(null)

  useEffect(() => {
    loadEmployees()
    if (isEdit) loadContract()
  }, [id])

  // When entity changes, default the governing law if user hasn't customized.
  useEffect(() => {
    if (!isEdit && form.entity && ENTITY_DEFAULT_LAW[form.entity]) {
      setForm(f => ({ ...f, governed_by: ENTITY_DEFAULT_LAW[f.entity] || f.governed_by }))
    }
  }, [form.entity, isEdit])

  // Load potential parent contracts for the selected employee (renewals).
  useEffect(() => {
    if (!form.employee_id) { setContractsForEmp([]); return }
    supabase.from('contracts')
      .select('id, title, contract_type, start_date, status, version')
      .eq('employee_id', form.employee_id)
      .order('created_at', { ascending: false })
      .then(({ data }) => setContractsForEmp((data || []).filter(c => c.id !== id)))
  }, [form.employee_id, id])

  async function loadEmployees() {
    const { data } = await supabase.from('employees')
      .select('id, first_name, last_name, job_title, entity, status')
      .order('first_name')
    setEmployees(data || [])
  }

  async function loadContract() {
    setLoading(true)
    try {
      const { data, error } = await supabase.from('contracts').select('*').eq('id', id).single()
      if (error) throw error
      setForm({
        ...EMPTY,
        ...data,
        end_date:           data.end_date           || '',
        renewal_date:       data.renewal_date       || '',
        parent_contract_id: data.parent_contract_id || '',
        salary:             data.salary             ?? '',
        commission_structure: data.commission_structure ? JSON.stringify(data.commission_structure, null, 2) : '',
        benefits:             data.benefits             ? JSON.stringify(data.benefits, null, 2) : '',
        notes: data.notes || '',
      })
      setExistingFileUrl(data.contract_file_url || null)
    } catch (e) {
      setErr(e.message || 'Could not load contract')
    } finally {
      setLoading(false)
    }
  }

  function set(field, value) { setForm(f => ({ ...f, [field]: value })) }

  function pickFile() { fileRef.current?.click() }

  function onFileChange(e) {
    const f = e.target.files?.[0]
    if (!f) return
    if (f.type !== 'application/pdf') { setErr('Only PDF files are accepted.'); return }
    if (f.size > 25 * 1024 * 1024)    { setErr('Max file size is 25 MB.');    return }
    setErr(null); setPendingFile(f)
  }

  function validate() {
    if (!form.employee_id)   return 'Employee is required.'
    if (!form.contract_type) return 'Contract type is required.'
    if (!form.entity)        return 'Entity is required.'
    if (!form.start_date)    return 'Start date is required.'
    if (form.end_date && form.end_date < form.start_date) return 'End date cannot be before start date.'
    if (form.commission_structure) {
      try { JSON.parse(form.commission_structure) } catch { return 'Commission structure must be valid JSON.' }
    }
    if (form.benefits) {
      try { JSON.parse(form.benefits) } catch { return 'Benefits must be valid JSON.' }
    }
    return null
  }

  async function uploadFile(contractId, employeeId) {
    if (!pendingFile) return null
    const safeName = pendingFile.name.replace(/[^A-Za-z0-9._-]/g, '_')
    const path = `${employeeId}/${contractId}/${Date.now()}_${safeName}`
    const { error } = await supabase.storage.from('contracts').upload(path, pendingFile, {
      cacheControl: '3600',
      contentType: 'application/pdf',
      upsert: false,
    })
    if (error) throw error
    return path
  }

  async function save(e) {
    e?.preventDefault()
    const v = validate(); if (v) { setErr(v); setOk(null); return }
    setSaving(true); setErr(null); setOk(null)

    const payload = { ...form }
    ;['end_date','renewal_date','parent_contract_id'].forEach(k => { if (payload[k] === '') payload[k] = null })
    payload.salary = payload.salary === '' ? null : Number(payload.salary)
    payload.probation_days     = payload.probation_days     === '' ? null : Number(payload.probation_days)
    payload.notice_period_days = payload.notice_period_days === '' ? null : Number(payload.notice_period_days)
    payload.commission_structure = payload.commission_structure ? JSON.parse(payload.commission_structure) : null
    payload.benefits             = payload.benefits             ? JSON.parse(payload.benefits)             : null

    try {
      let contractId = id
      if (isEdit) {
        const { error } = await supabase.from('contracts').update(payload).eq('id', id)
        if (error) throw error
      } else {
        const { data, error } = await supabase.from('contracts').insert(payload).select('id').single()
        if (error) throw error
        contractId = data.id
      }

      if (pendingFile) {
        const path = await uploadFile(contractId, payload.employee_id)
        if (path) {
          const { error } = await supabase.from('contracts').update({ contract_file_url: path }).eq('id', contractId)
          if (error) throw error
        }
      }

      setOk('Saved.')
      navigate(`/hr/contracts/${contractId}`, { replace: true })
    } catch (e) {
      setErr(e.message || 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  async function destroy() {
    if (!isEdit) return
    if (!confirm('Delete this contract? This cannot be undone.')) return
    setSaving(true); setErr(null)
    try {
      if (existingFileUrl) {
        await supabase.storage.from('contracts').remove([existingFileUrl])
      }
      const { error } = await supabase.from('contracts').delete().eq('id', id)
      if (error) throw error
      navigate('/hr/contracts', { replace: true })
    } catch (e) {
      setErr(e.message || 'Delete failed')
      setSaving(false)
    }
  }

  if (loading) return <div className="text-center text-sm text-g400 py-20">Loading…</div>

  const pdfFileName = pendingFile?.name || (existingFileUrl ? existingFileUrl.split('/').pop() : null)

  return (
    <form onSubmit={save} className="w-full max-w-4xl">
      <button
        type="button"
        onClick={() => navigate(isEdit ? `/hr/contracts/${id}` : '/hr/contracts')}
        className="text-sm text-g600 hover:text-p700 transition cursor-pointer mb-4 flex items-center gap-1.5"
      >
        <ArrowLeft size={14} /> {isEdit ? 'Back to contract' : 'Back to contracts'}
      </button>

      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight">
            {isEdit ? 'Edit contract' : 'New contract'}
          </h1>
          <p className="text-sm text-g600 mt-1">
            {isEdit ? 'Update terms, status or attach a new signed copy.' : 'Draft a new agreement and optionally attach the signed PDF.'}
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

      <Section title="Parties & Type">
        <Grid cols={2}>
          <Select label="Employee *" value={form.employee_id} onChange={v => set('employee_id', v)}
            options={employees.map(e => ({
              value: e.id,
              label: `${e.first_name || ''} ${e.last_name || ''}`.trim() + (e.job_title ? ` · ${e.job_title}` : ''),
            }))} blank disabled={isEdit} />
          <Select label="Contract type *" value={form.contract_type} onChange={v => set('contract_type', v)} options={CONTRACT_TYPES} />
          <Select label="Entity *"        value={form.entity}        onChange={v => set('entity', v)}        options={ENTITIES} />
          <Select label="Governing law"   value={form.governed_by}   onChange={v => set('governed_by', v)}   options={GOVERNING_LAWS} />
        </Grid>
      </Section>

      <Section title="Term">
        <Grid cols={3}>
          <Input  label="Title"             value={form.title}      onChange={v => set('title', v)} placeholder="Senior Engineer Agreement" />
          <Input  label="Start date *"      type="date" value={form.start_date} onChange={v => set('start_date', v)} />
          <Input  label="End date"          type="date" value={form.end_date}   onChange={v => set('end_date', v)} />
          <Input  label="Probation (days)"  type="number" value={form.probation_days}     onChange={v => set('probation_days', v)} />
          <Input  label="Notice (days)"     type="number" value={form.notice_period_days} onChange={v => set('notice_period_days', v)} />
          <Input  label="Renewal date"      type="date"   value={form.renewal_date}       onChange={v => set('renewal_date', v)} />
        </Grid>
      </Section>

      <Section title="Compensation">
        <Grid cols={3}>
          <Input  label="Salary"     type="number" value={form.salary}   onChange={v => set('salary', v)} placeholder="0.00" />
          <Select label="Currency"   value={form.currency} onChange={v => set('currency', v)} options={CURRENCIES} />
          <Select label="Status"     value={form.status}   onChange={v => set('status', v)}   options={CONTRACT_STATUSES} />
        </Grid>
        <div className="grid grid-cols-2 gap-4 mt-4">
          <Textarea
            label='Commission structure (JSON)'
            value={form.commission_structure}
            onChange={v => set('commission_structure', v)}
            placeholder='e.g. {"tier1": "10%", "tier2": "15% above $50k"}'
            mono
            rows={5}
          />
          <Textarea
            label="Benefits (JSON)"
            value={form.benefits}
            onChange={v => set('benefits', v)}
            placeholder='e.g. {"health": "private", "annual_leave_days": 21}'
            mono
            rows={5}
          />
        </div>
      </Section>

      {contractsForEmp.length > 0 && (
        <Section title="Renewal / Versioning">
          <Select
            label="Parent contract (if this renews/replaces an existing one)"
            value={form.parent_contract_id}
            onChange={v => set('parent_contract_id', v)}
            options={contractsForEmp.map(c => ({
              value: c.id,
              label: `${c.title || c.contract_type} · started ${c.start_date} · v${c.version} · ${c.status}`,
            }))}
            blank
          />
        </Section>
      )}

      <Section title="Document">
        <input ref={fileRef} type="file" accept="application/pdf" onChange={onFileChange} className="hidden" />
        <div className="flex items-center gap-3">
          <button type="button" onClick={pickFile}
            className="px-4 py-2 border-[1.5px] border-g200 bg-white text-p700 rounded-xl text-sm font-medium hover:border-p400 transition cursor-pointer flex items-center gap-1.5">
            <Upload size={14} /> {pdfFileName ? 'Replace PDF' : 'Attach PDF'}
          </button>
          {pdfFileName && (
            <div className="flex items-center gap-2 text-sm text-g700 bg-p50 px-3 py-1.5 rounded-lg">
              <FileText size={14} className="text-p500" />
              <span className="truncate max-w-[260px]">{pdfFileName}</span>
              {pendingFile && (
                <button type="button" onClick={() => setPendingFile(null)} className="text-g500 hover:text-rose-600 cursor-pointer">
                  <X size={14} />
                </button>
              )}
            </div>
          )}
          <span className="text-xs text-g400 ml-auto">PDF · max 25 MB</span>
        </div>
      </Section>

      <Section title="Notes">
        <Textarea label="Internal notes (not shown to employee)" value={form.notes} onChange={v => set('notes', v)} rows={3} />
      </Section>

      <div className="flex justify-end gap-2 mt-6">
        <button type="button" onClick={() => navigate(isEdit ? `/hr/contracts/${id}` : '/hr/contracts')}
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

function Input({ label, value, onChange, type = 'text', placeholder }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-g600 mb-1.5">{label}</span>
      <input
        type={type}
        value={value ?? ''}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white text-p900 outline-none focus:border-p500 focus:ring-3 focus:ring-p600/10 placeholder:text-g400"
      />
    </label>
  )
}

function Select({ label, value, onChange, options, blank, disabled }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-g600 mb-1.5">{label}</span>
      <select
        value={value ?? ''}
        onChange={e => onChange(e.target.value)}
        disabled={disabled}
        className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white text-p900 outline-none focus:border-p500 focus:ring-3 focus:ring-p600/10 cursor-pointer disabled:bg-g50 disabled:cursor-not-allowed"
      >
        {blank && <option value="">—</option>}
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  )
}

function Textarea({ label, value, onChange, placeholder, rows = 3, mono }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-g600 mb-1.5">{label}</span>
      <textarea
        rows={rows}
        value={value ?? ''}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white text-p900 outline-none focus:border-p500 focus:ring-3 focus:ring-p600/10 placeholder:text-g400 resize-y ${mono ? 'font-mono text-xs' : ''}`}
      />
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
