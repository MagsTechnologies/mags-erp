import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft, Plus, Edit3, Trash2, Save, X, Settings2, AlertCircle, CheckCircle2, Loader2,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import RoleGuard from '../../components/auth/RoleGuard'
import { ENTITIES, DIVISIONS, EMPLOYMENT_TYPES, labelFor } from '../../lib/hrConstants'
import { DOCUMENT_TYPES, docTypeLabel } from '../../lib/documentConstants'

const EMPTY = {
  document_type: 'custom',
  name: '',
  description: '',
  applies_to_entities: [],
  applies_to_divisions: [],
  applies_to_employment_types: [],
  template_file_url: '',
  is_required: true,
  expiry_months: '',
}

export default function DocumentTemplatesPage() {
  return (
    <RoleGuard roles={['admin']}>
      <Inner />
    </RoleGuard>
  )
}

function Inner() {
  const navigate = useNavigate()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(null)   // template object or null
  const [showNew, setShowNew] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [ok, setOk] = useState(null)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('document_templates')
        .select('*')
        .order('document_type')
      if (error) throw error
      setRows(data || [])
    } catch (e) {
      setErr(e.message)
    } finally {
      setLoading(false)
    }
  }

  async function save(form, id) {
    setBusy(true); setErr(null); setOk(null)
    try {
      const payload = { ...form }
      payload.expiry_months = payload.expiry_months === '' ? null : Number(payload.expiry_months)
      ;['applies_to_entities','applies_to_divisions','applies_to_employment_types'].forEach(k => {
        if (Array.isArray(payload[k]) && payload[k].length === 0) payload[k] = null
      })
      if (id) {
        const { error } = await supabase.from('document_templates').update(payload).eq('id', id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('document_templates').insert(payload)
        if (error) throw error
      }
      setOk('Saved.')
      setEditing(null); setShowNew(false)
      await load()
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function destroy(id) {
    if (!confirm('Delete this template? Existing documents already issued from it stay intact.')) return
    setBusy(true); setErr(null); setOk(null)
    try {
      const { error } = await supabase.from('document_templates').delete().eq('id', id)
      if (error) throw error
      setOk('Deleted.')
      await load()
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="w-full max-w-6xl">
      <button
        onClick={() => navigate('/hr/documents')}
        className="text-sm text-g600 hover:text-p700 transition cursor-pointer mb-4 flex items-center gap-1.5"
      >
        <ArrowLeft size={14} /> Back to documents
      </button>

      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight flex items-center gap-2">
            <Settings2 size={22} className="text-p400" /> Document Templates
          </h1>
          <p className="text-sm text-g600 mt-1">
            Required agreements auto-issued on hire. Change targeting (entity / division / employment type) here.
          </p>
        </div>
        <button onClick={() => { setShowNew(true); setEditing(null) }}
          className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5">
          <Plus size={14} /> New template
        </button>
      </div>

      {err && <Banner kind="error">{err}</Banner>}
      {ok  && <Banner kind="ok">{ok}</Banner>}

      {showNew && (
        <TemplateEditor
          template={EMPTY}
          onSave={(form) => save(form, null)}
          onCancel={() => setShowNew(false)}
          busy={busy}
        />
      )}

      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="text-center text-sm text-g400 py-12">Loading templates…</div>
        ) : rows.length === 0 ? (
          <div className="text-center text-sm text-g400 py-12">No templates yet.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-g50 border-b border-g100">
              <tr className="text-left text-[11px] uppercase tracking-wider text-g500">
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Targeting</th>
                <th className="px-4 py-3 font-semibold">Required</th>
                <th className="px-4 py-3 font-semibold">Expiry</th>
                <th className="px-4 py-3 font-semibold w-24"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id} className="border-b border-g100 last:border-0 hover:bg-p50/40 transition">
                  <td className="px-4 py-3">
                    <div className="font-medium text-p900">{r.name}</div>
                    {r.description && <div className="text-xs text-g500 mt-0.5">{r.description}</div>}
                  </td>
                  <td className="px-4 py-3 text-g700">{docTypeLabel(r.document_type)}</td>
                  <td className="px-4 py-3 text-xs text-g600">
                    <Targeting tpl={r} />
                  </td>
                  <td className="px-4 py-3">
                    {r.is_required
                      ? <span className="text-[11px] px-2 py-0.5 rounded-full font-medium border bg-rose-50 text-rose-700 border-rose-200">Required</span>
                      : <span className="text-[11px] px-2 py-0.5 rounded-full font-medium border bg-g50 text-g600 border-g200">Optional</span>}
                  </td>
                  <td className="px-4 py-3 text-g700">{r.expiry_months ? `${r.expiry_months}mo` : '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1 justify-end">
                      <button onClick={() => { setEditing(r); setShowNew(false) }}
                        className="p-1.5 rounded-lg hover:bg-p100 text-g600 hover:text-p700 cursor-pointer transition">
                        <Edit3 size={14} />
                      </button>
                      <button onClick={() => destroy(r.id)} disabled={busy}
                        className="p-1.5 rounded-lg hover:bg-rose-100 text-g600 hover:text-rose-700 cursor-pointer transition disabled:opacity-50">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-6 overflow-auto" onClick={() => setEditing(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl my-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b border-g100">
              <h2 className="text-base font-semibold text-p900">Edit template</h2>
              <button onClick={() => setEditing(null)} className="p-1.5 hover:bg-g100 rounded-lg cursor-pointer">
                <X size={16} className="text-g600" />
              </button>
            </div>
            <div className="p-5">
              <TemplateEditor
                template={editing}
                onSave={(form) => save(form, editing.id)}
                onCancel={() => setEditing(null)}
                busy={busy}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Targeting({ tpl }) {
  const tags = []
  if (tpl.applies_to_entities?.length)        tags.push(...tpl.applies_to_entities.map(e => labelFor(ENTITIES, e)))
  if (tpl.applies_to_divisions?.length)       tags.push(...tpl.applies_to_divisions.map(d => labelFor(DIVISIONS, d)))
  if (tpl.applies_to_employment_types?.length)tags.push(...tpl.applies_to_employment_types.map(t => labelFor(EMPLOYMENT_TYPES, t)))
  if (tags.length === 0) return <span className="text-g400 italic">All employees</span>
  return (
    <div className="flex flex-wrap gap-1">
      {tags.map((t, i) => (
        <span key={i} className="text-[11px] px-1.5 py-0.5 rounded bg-p50 text-p700 border border-p100">{t}</span>
      ))}
    </div>
  )
}

function TemplateEditor({ template, onSave, onCancel, busy }) {
  const [form, setForm] = useState({
    ...template,
    applies_to_entities:         template.applies_to_entities || [],
    applies_to_divisions:        template.applies_to_divisions || [],
    applies_to_employment_types: template.applies_to_employment_types || [],
    expiry_months:               template.expiry_months ?? '',
  })

  function set(field, value) { setForm(f => ({ ...f, [field]: value })) }

  function toggle(field, value) {
    setForm(f => {
      const cur = f[field] || []
      return {
        ...f,
        [field]: cur.includes(value) ? cur.filter(x => x !== value) : [...cur, value],
      }
    })
  }

  function submit(e) {
    e.preventDefault()
    if (!form.name?.trim()) return
    onSave(form)
  }

  return (
    <form onSubmit={submit} className={template.id ? '' : 'bg-p50 border-2 border-p200 rounded-2xl p-5 mb-5'}>
      {!template.id && <h3 className="text-sm font-semibold text-p900 mb-4">New template</h3>}
      <div className="grid grid-cols-2 gap-4 mb-4">
        <Field label="Name *">
          <input value={form.name} onChange={e => set('name', e.target.value)}
            className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white focus:border-p500 focus:ring-3 focus:ring-p600/10 outline-none" />
        </Field>
        <Field label="Type">
          <select value={form.document_type} onChange={e => set('document_type', e.target.value)}
            className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white focus:border-p500 focus:ring-3 focus:ring-p600/10 outline-none cursor-pointer">
            {DOCUMENT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </Field>
        <Field label="Description" full>
          <textarea rows={2} value={form.description ?? ''} onChange={e => set('description', e.target.value)}
            className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white focus:border-p500 focus:ring-3 focus:ring-p600/10 outline-none resize-y" />
        </Field>
        <Field label="Template file URL">
          <input value={form.template_file_url ?? ''} onChange={e => set('template_file_url', e.target.value)} placeholder="storage path or external URL"
            className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white focus:border-p500 focus:ring-3 focus:ring-p600/10 outline-none" />
        </Field>
        <Field label="Expiry (months)">
          <input type="number" min="0" value={form.expiry_months ?? ''} onChange={e => set('expiry_months', e.target.value)} placeholder="—"
            className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white focus:border-p500 focus:ring-3 focus:ring-p600/10 outline-none" />
        </Field>
      </div>

      <Field label="Applies to entities (none = all)" full>
        <Pills options={ENTITIES} selected={form.applies_to_entities} onToggle={v => toggle('applies_to_entities', v)} />
      </Field>
      <Field label="Applies to divisions (none = all)" full>
        <Pills options={DIVISIONS} selected={form.applies_to_divisions} onToggle={v => toggle('applies_to_divisions', v)} />
      </Field>
      <Field label="Applies to employment types (none = all)" full>
        <Pills options={EMPLOYMENT_TYPES} selected={form.applies_to_employment_types} onToggle={v => toggle('applies_to_employment_types', v)} />
      </Field>

      <label className="flex items-center gap-2 mb-4 cursor-pointer">
        <input type="checkbox" checked={!!form.is_required} onChange={e => set('is_required', e.target.checked)}
          className="w-4 h-4 accent-p600 cursor-pointer" />
        <span className="text-sm text-g700">Required (auto-issued to matching new hires)</span>
      </label>

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel}
          className="px-4 py-2 border-[1.5px] border-g200 bg-white text-g700 rounded-xl text-sm font-medium hover:border-p400 transition cursor-pointer">
          Cancel
        </button>
        <button type="submit" disabled={busy || !form.name?.trim()}
          className="px-5 py-2 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
        </button>
      </div>
    </form>
  )
}

function Field({ label, children, full }) {
  return (
    <label className={`block ${full ? 'col-span-2 mb-4' : ''}`}>
      <span className="block text-xs font-medium text-g600 mb-1.5">{label}</span>
      {children}
    </label>
  )
}

function Pills({ options, selected, onToggle }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map(o => {
        const active = selected.includes(o.value)
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onToggle(o.value)}
            className={`px-2.5 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
              active ? 'bg-p600 text-white border-p600' : 'bg-white text-g700 border-g200 hover:border-p400'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

function Banner({ kind, children }) {
  const cls = kind === 'ok'
    ? 'bg-green-50 text-green-700 border-green-200'
    : 'bg-rose-50 text-rose-700 border-rose-200'
  return (
    <div className={`flex items-center gap-2 text-sm px-3.5 py-2.5 rounded-lg border mb-5 ${cls}`}>
      {kind === 'ok' ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}{children}
    </div>
  )
}
