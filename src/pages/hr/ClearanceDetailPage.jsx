import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, AlertCircle, CheckCircle2, Award, Loader2, Calendar,
  Save, X, Banknote, Monitor, Users as UsersIcon, Briefcase, ShieldCheck, Printer,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import RoleGuard, { Show } from '../../components/auth/RoleGuard'
import {
  CLEARANCE_CATEGORIES, ITEM_STATUSES, categoryMeta, clearanceStatusMeta, itemStatusMeta,
} from '../../lib/clearanceConstants'
import { ENTITIES, ENTITY_COLORS, labelFor } from '../../lib/hrConstants'

const CAT_ICONS = {
  it: Monitor,
  finance: Banknote,
  hr: UsersIcon,
  department: Briefcase,
  compliance: ShieldCheck,
}

function fmtDate(d) {
  if (!d) return '—'
  const dt = new Date(d)
  return isNaN(dt) ? d : dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function ClearanceDetailPage() {
  return (
    <RoleGuard roles={['admin','manager']}>
      <Inner />
    </RoleGuard>
  )
}

function Inner() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [clearance, setClearance] = useState(null)
  const [items, setItems] = useState([])
  const [employees, setEmployees] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [ok, setOk] = useState(null)
  const [editingItem, setEditingItem] = useState(null)

  useEffect(() => { load() }, [id])

  async function load() {
    setLoading(true); setErr(null)
    try {
      const [{ data: cl, error: e1 }, { data: its, error: e2 }, { data: emps }] = await Promise.all([
        supabase.from('clearances').select(`
          *,
          employees:employee_id (
            id, first_name, last_name, full_name_ar, photo_url, entity, division, job_title,
            email, hire_date, status
          )
        `).eq('id', id).single(),
        supabase.from('clearance_items').select(`
          *,
          responsible:responsible_employee_id ( id, first_name, last_name, photo_url )
        `).eq('clearance_id', id).order('category').order('sort_order'),
        supabase.from('employees').select('id, first_name, last_name, job_title, role').eq('status', 'active').order('first_name'),
      ])
      if (e1) throw e1
      if (e2) throw e2
      setClearance(cl)
      setItems(its || [])
      setEmployees(emps || [])
    } catch (e) {
      setErr(e.message || 'Could not load clearance')
    } finally {
      setLoading(false)
    }
  }

  const grouped = useMemo(() => {
    const g = {}
    CLEARANCE_CATEGORIES.forEach(c => g[c.value] = [])
    items.forEach(i => { (g[i.category] = g[i.category] || []).push(i) })
    return g
  }, [items])

  const progress = useMemo(() => {
    const total = items.length
    const done  = items.filter(i => i.status !== 'pending').length
    const pct   = total > 0 ? Math.round((done / total) * 100) : 0
    const byCat = {}
    CLEARANCE_CATEGORIES.forEach(c => {
      const its = grouped[c.value] || []
      byCat[c.value] = {
        total: its.length,
        done: its.filter(i => i.status !== 'pending').length,
      }
    })
    return { total, done, pct, byCat }
  }, [items, grouped])

  // Finance must be cleared before final settlement.
  const financeBlocked = (progress.byCat.finance?.done || 0) < (progress.byCat.finance?.total || 0)

  async function updateItem(itemId, patch) {
    setBusy(true); setErr(null); setOk(null)
    try {
      if (patch.status && patch.status !== 'pending' && !patch.completion_date) {
        patch.completion_date = new Date().toISOString()
      }
      if (patch.status === 'pending') patch.completion_date = null
      const { error } = await supabase.from('clearance_items').update(patch).eq('id', itemId)
      if (error) throw error
      await load()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  async function completeClearance() {
    if (progress.done < progress.total) {
      if (!confirm(`${progress.total - progress.done} item${progress.total - progress.done !== 1 ? 's' : ''} still pending. Complete anyway?`)) return
    }
    setBusy(true); setErr(null); setOk(null)
    try {
      const { error } = await supabase.from('clearances').update({
        status: 'completed',
        completed_date: new Date().toISOString(),
      }).eq('id', id)
      if (error) throw error
      setOk('Clearance marked complete.')
      await load()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  async function reopenClearance() {
    setBusy(true); setErr(null); setOk(null)
    try {
      const { error } = await supabase.from('clearances').update({
        status: 'in_progress', completed_date: null,
      }).eq('id', id)
      if (error) throw error
      setOk('Re-opened.')
      await load()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  if (loading) return <div className="text-center text-sm text-g400 py-20">Loading…</div>

  if (err && !clearance) {
    return (
      <div className="max-w-md mx-auto bg-white border-[1.5px] border-g100 rounded-2xl p-8 text-center mt-12">
        <AlertCircle size={28} className="text-rose-500 mx-auto mb-3" />
        <h2 className="text-base font-semibold text-p900 mb-1">Clearance unavailable</h2>
        <p className="text-sm text-g600 mb-5">{err}</p>
        <button onClick={() => navigate('/hr/clearances')} className="px-4 py-2 bg-p600 text-white rounded-lg text-sm font-medium hover:bg-p700">
          Back
        </button>
      </div>
    )
  }
  if (!clearance) return null

  const emp = clearance.employees
  const empName = `${emp?.first_name || ''} ${emp?.last_name || ''}`.trim() || '—'
  const status = clearanceStatusMeta(clearance.status)

  return (
    <div className="w-full max-w-6xl">
      <button onClick={() => navigate('/hr/clearances')}
        className="text-sm text-g600 hover:text-p700 transition cursor-pointer mb-4 flex items-center gap-1.5">
        <ArrowLeft size={14} /> Back to clearances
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
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${status.cls}`}>{status.label}</span>
              <span className={`text-[11px] px-2 py-0.5 rounded-md font-medium border ${ENTITY_COLORS[emp?.entity] || 'bg-g50 text-g600 border-g200'}`}>
                {labelFor(ENTITIES, emp?.entity)}
              </span>
            </div>
            <h1 className="text-xl font-semibold text-p900 tracking-tight">
              <Link to={`/hr/directory/${emp?.id}`} className="hover:underline">{empName}</Link>
            </h1>
            <div className="text-sm text-g600 mt-0.5">{emp?.job_title || ''}</div>
            <div className="flex gap-4 text-xs text-g500 mt-2">
              <span><Calendar size={11} className="inline mr-1" />Initiated {fmtDate(clearance.initiated_date)}</span>
              {clearance.last_working_date && <span>Last working {fmtDate(clearance.last_working_date)}</span>}
              {clearance.completed_date && <span>Completed {fmtDate(clearance.completed_date)}</span>}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0 justify-end">
          <Show when={['admin']}>
            {clearance.status === 'in_progress' && (
              <button onClick={completeClearance} disabled={busy}
                className="px-4 py-2 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
                {busy ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                Complete clearance
              </button>
            )}
            {clearance.status === 'completed' && (
              <>
                <button onClick={() => window.open(`/hr/clearances/${id}/certificate`, '_blank')}
                  className="px-4 py-2 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5">
                  <Award size={14} /> Issue certificate
                </button>
                <button onClick={reopenClearance} disabled={busy}
                  className="px-4 py-2 border-[1.5px] border-g200 bg-white text-g700 rounded-xl text-sm font-medium hover:border-p400 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
                  Re-open
                </button>
              </>
            )}
          </Show>
        </div>
      </div>

      {/* Progress + finance gate */}
      <div className="grid grid-cols-3 gap-6 mb-6">
        <div className="col-span-2 bg-white border-[1.5px] border-g100 rounded-2xl p-5">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-semibold text-p900">Overall progress</h3>
            <span className="text-sm text-g600 tabular-nums">{progress.done} / {progress.total}</span>
          </div>
          <div className="h-2 bg-g100 rounded-full overflow-hidden mb-4">
            <div
              className={`h-full rounded-full transition-all ${progress.pct === 100 ? 'bg-green-500' : progress.pct >= 50 ? 'bg-p500' : 'bg-amber-500'}`}
              style={{ width: `${progress.pct}%` }}
            />
          </div>
          <div className="grid grid-cols-5 gap-2">
            {CLEARANCE_CATEGORIES.map(c => {
              const p = progress.byCat[c.value] || { total: 0, done: 0 }
              const Icon = CAT_ICONS[c.value]
              return (
                <div key={c.value} className={`rounded-xl border p-2.5 ${c.cls}`}>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider">
                    {Icon && <Icon size={11} />}{c.label}
                  </div>
                  <div className="text-lg font-bold mt-1 tabular-nums">{p.done}/{p.total}</div>
                </div>
              )
            })}
          </div>
        </div>

        <div className={`rounded-2xl border-[1.5px] p-5 ${financeBlocked ? 'bg-amber-50 border-amber-200' : 'bg-green-50 border-green-200'}`}>
          <h3 className={`text-sm font-semibold mb-2 flex items-center gap-1.5 ${financeBlocked ? 'text-amber-800' : 'text-green-800'}`}>
            <Banknote size={16} />
            Final settlement
          </h3>
          {financeBlocked ? (
            <>
              <p className="text-xs text-amber-800 mb-2">
                <strong>Hold final salary disbursement</strong> until all Finance items are cleared.
              </p>
              <p className="text-xs text-amber-700">
                {progress.byCat.finance?.total - progress.byCat.finance?.done} pending of {progress.byCat.finance?.total}.
              </p>
            </>
          ) : (
            <p className="text-xs text-green-800">
              Finance has cleared all items. Final settlement may be released.
            </p>
          )}
        </div>
      </div>

      {err && <Banner kind="error">{err}</Banner>}
      {ok  && <Banner kind="ok">{ok}</Banner>}

      {/* Items by category */}
      <div className="space-y-5">
        {CLEARANCE_CATEGORIES.map(c => {
          const its = grouped[c.value] || []
          if (its.length === 0) return null
          const p = progress.byCat[c.value] || { total: 0, done: 0 }
          const Icon = CAT_ICONS[c.value]
          return (
            <div key={c.value} className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
              <div className={`flex justify-between items-center px-5 py-3 border-b ${c.cls.replace('text-', 'text-').replace('bg-', 'bg-')} bg-opacity-50`}>
                <div className="flex items-center gap-2">
                  {Icon && <Icon size={16} />}
                  <span className="text-sm font-semibold">{c.label}</span>
                </div>
                <span className="text-xs font-medium tabular-nums">{p.done}/{p.total}</span>
              </div>
              <ul className="divide-y divide-g100">
                {its.map(it => (
                  <ChecklistItem
                    key={it.id}
                    item={it}
                    employees={employees}
                    onUpdate={(patch) => updateItem(it.id, patch)}
                    onEdit={() => setEditingItem(it)}
                    busy={busy}
                    locked={clearance.status !== 'in_progress'}
                  />
                ))}
              </ul>
            </div>
          )
        })}
      </div>

      {editingItem && (
        <ItemEditModal
          item={editingItem}
          employees={employees}
          onClose={() => setEditingItem(null)}
          onSave={async (patch) => {
            await updateItem(editingItem.id, patch)
            setEditingItem(null)
          }}
          busy={busy}
        />
      )}
    </div>
  )
}

function ChecklistItem({ item, employees, onUpdate, onEdit, busy, locked }) {
  const meta = itemStatusMeta(item.status)
  const isDone = item.status !== 'pending'
  return (
    <li className={`px-5 py-3 flex items-center gap-3 ${isDone ? 'bg-g50/40' : ''}`}>
      <button
        type="button"
        disabled={busy || locked}
        onClick={() => onUpdate({ status: isDone ? 'pending' : 'completed' })}
        className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 cursor-pointer transition disabled:cursor-not-allowed ${
          isDone ? 'bg-green-500 border-green-500' : 'border-g300 hover:border-p400'
        }`}
        title={locked ? 'Re-open the clearance to edit' : ''}
      >
        {isDone && <CheckCircle2 size={12} className="text-white" />}
      </button>

      <div className="flex-1 min-w-0">
        <div className={`text-sm ${isDone ? 'text-g500 line-through' : 'text-p900 font-medium'} truncate`}>
          {item.item_name}
        </div>
        <div className="text-xs text-g500 truncate flex items-center gap-2 mt-0.5">
          {item.responsible
            ? <span>→ {`${item.responsible.first_name || ''} ${item.responsible.last_name || ''}`.trim()}</span>
            : <span className="italic">Unassigned</span>}
          {item.completion_date && <span>· done {fmtDate(item.completion_date)}</span>}
          {item.notes && <span className="text-g400 truncate">· {item.notes}</span>}
        </div>
      </div>

      <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border shrink-0 ${meta.cls}`}>{meta.label}</span>

      <select
        value={item.status}
        disabled={busy || locked}
        onChange={e => onUpdate({ status: e.target.value })}
        className="text-xs px-2 py-1 border border-g200 rounded-md bg-white text-g700 cursor-pointer focus:border-p500 outline-none disabled:cursor-not-allowed disabled:opacity-50"
      >
        {ITEM_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
      </select>

      <button onClick={onEdit} disabled={locked}
        className="text-xs text-p600 hover:text-p700 cursor-pointer shrink-0 disabled:opacity-30 disabled:cursor-not-allowed">
        Edit
      </button>
    </li>
  )
}

function ItemEditModal({ item, employees, onClose, onSave, busy }) {
  const [responsible, setResponsible] = useState(item.responsible_employee_id || '')
  const [notes, setNotes]             = useState(item.notes || '')

  return (
    <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-6" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 border-b border-g100">
          <h2 className="text-base font-semibold text-p900">Edit item</h2>
          <button onClick={onClose} className="p-1.5 hover:bg-g100 rounded-lg cursor-pointer">
            <X size={16} className="text-g600" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div className="text-sm text-g700 font-medium">{item.item_name}</div>

          <label className="block">
            <span className="block text-xs font-medium text-g600 mb-1.5">Responsible</span>
            <select value={responsible} onChange={e => setResponsible(e.target.value)}
              className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white focus:border-p500 focus:ring-3 focus:ring-p600/10 outline-none cursor-pointer">
              <option value="">Unassigned</option>
              {employees.map(e => (
                <option key={e.id} value={e.id}>
                  {`${e.first_name || ''} ${e.last_name || ''}`.trim()}{e.job_title ? ` · ${e.job_title}` : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-g600 mb-1.5">Notes</span>
            <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)}
              className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white focus:border-p500 focus:ring-3 focus:ring-p600/10 outline-none resize-y" />
          </label>
        </div>
        <div className="flex justify-end gap-2 p-5 border-t border-g100">
          <button onClick={onClose}
            className="px-4 py-2 border-[1.5px] border-g200 bg-white text-g700 rounded-xl text-sm font-medium hover:border-p400 transition cursor-pointer">
            Cancel
          </button>
          <button onClick={() => onSave({ responsible_employee_id: responsible || null, notes: notes || null })}
            disabled={busy}
            className="px-5 py-2 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
            <Save size={14} /> Save
          </button>
        </div>
      </div>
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
