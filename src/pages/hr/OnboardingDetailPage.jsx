import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, AlertCircle, CheckCircle2, Loader2, Calendar, Save, X,
  Banknote, Monitor, Users as UsersIcon, Briefcase, ShieldCheck, PartyPopper, Sparkles,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'
import RoleGuard, { Show } from '../../components/auth/RoleGuard'
import {
  ONBOARDING_CATEGORIES, ONBOARDING_ITEM_STATUSES,
  onbStatusMeta, onbItemStatusMeta,
} from '../../lib/onboardingConstants'
import { ENTITIES, ENTITY_COLORS, labelFor } from '../../lib/hrConstants'

const CAT_ICONS = {
  hr: UsersIcon,
  it: Monitor,
  compliance: ShieldCheck,
  department: Briefcase,
  finance: Banknote,
}

function fmtDate(d) {
  if (!d) return '—'
  const dt = new Date(d)
  return isNaN(dt) ? d : dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function OnboardingDetailPage() {
  return (
    <RoleGuard roles={['admin','manager','employee']}>
      <Inner />
    </RoleGuard>
  )
}

function Inner() {
  const { id } = useParams()
  const navigate = useNavigate()
  const myEmployeeId = useAuthStore(s => s.profile?.id)
  const myRole       = useAuthStore(s => s.profile?.role) || 'employee'
  const isStaff      = myRole === 'admin' || myRole === 'manager'

  const [onboarding, setOnboarding] = useState(null)
  const [items, setItems] = useState([])
  const [employees, setEmployees] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [ok, setOk] = useState(null)
  const [editingItem, setEditingItem] = useState(null)
  const [showCelebration, setShowCelebration] = useState(false)

  useEffect(() => { load() }, [id])

  async function load() {
    setLoading(true); setErr(null)
    try {
      const [{ data: ob, error: e1 }, { data: its, error: e2 }, { data: emps }] = await Promise.all([
        supabase.from('onboardings').select(`
          *,
          employees:employee_id (
            id, first_name, last_name, full_name_ar, photo_url, entity, division, job_title,
            email, hire_date, status
          )
        `).eq('id', id).single(),
        supabase.from('onboarding_items').select(`
          *,
          responsible:responsible_employee_id ( id, first_name, last_name, photo_url )
        `).eq('onboarding_id', id).order('category').order('sort_order'),
        isStaff
          ? supabase.from('employees').select('id, first_name, last_name, job_title, role').eq('status', 'active').order('first_name')
          : Promise.resolve({ data: [] }),
      ])
      if (e1) throw e1
      if (e2) throw e2
      setOnboarding(ob)
      setItems(its || [])
      setEmployees(emps || [])
    } catch (e) {
      setErr(e.message || 'Could not load onboarding')
    } finally {
      setLoading(false)
    }
  }

  const grouped = useMemo(() => {
    const g = {}
    ONBOARDING_CATEGORIES.forEach(c => g[c.value] = [])
    items.forEach(i => { (g[i.category] = g[i.category] || []).push(i) })
    return g
  }, [items])

  const progress = useMemo(() => {
    const total = items.length
    const done  = items.filter(i => i.status !== 'pending').length
    const pct   = total > 0 ? Math.round((done / total) * 100) : 0
    const byCat = {}
    ONBOARDING_CATEGORIES.forEach(c => {
      const its = grouped[c.value] || []
      byCat[c.value] = {
        total: its.length,
        done: its.filter(i => i.status !== 'pending').length,
      }
    })
    return { total, done, pct, byCat }
  }, [items, grouped])

  const myItems = useMemo(
    () => items.filter(i => i.responsible_employee_id === myEmployeeId && i.status === 'pending'),
    [items, myEmployeeId]
  )

  // Permission rules:
  //   - admin       : edit anything
  //   - manager     : edit anything for their direct reports (already filtered by RLS)
  //   - employee    : may complete items where they are the responsible_employee_id,
  //                   OR mark hr/department items as complete on their own onboarding
  const isOwnOnboarding = onboarding?.employee_id === myEmployeeId
  function canEditItem(item) {
    if (myRole === 'admin' || myRole === 'manager') return true
    if (item.responsible_employee_id === myEmployeeId) return true
    if (isOwnOnboarding) return true   // self-attest items on your own onboarding
    return false
  }

  async function updateItem(itemId, patch) {
    setBusy(true); setErr(null); setOk(null)
    try {
      if (patch.status && patch.status !== 'pending' && !patch.completion_date) {
        patch.completion_date = new Date().toISOString()
      }
      if (patch.status === 'pending') patch.completion_date = null
      const { error } = await supabase.from('onboarding_items').update(patch).eq('id', itemId)
      if (error) throw error
      await load()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  async function completeOnboarding() {
    if (progress.done < progress.total) {
      if (!confirm(`${progress.total - progress.done} item${progress.total - progress.done !== 1 ? 's' : ''} still pending. Complete anyway?`)) return
    }
    setBusy(true); setErr(null); setOk(null)
    try {
      const { error } = await supabase.from('onboardings').update({
        status: 'completed',
        completed_date: new Date().toISOString(),
      }).eq('id', id)
      if (error) throw error
      setShowCelebration(true)
      setTimeout(() => setShowCelebration(false), 3500)
      await load()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  async function reopenOnboarding() {
    setBusy(true); setErr(null); setOk(null)
    try {
      const { error } = await supabase.from('onboardings').update({
        status: 'in_progress', completed_date: null,
      }).eq('id', id)
      if (error) throw error
      setOk('Re-opened.')
      await load()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  if (loading) return <div className="text-center text-sm text-g400 py-20">Loading…</div>

  if (err && !onboarding) {
    return (
      <div className="max-w-md mx-auto bg-white border-[1.5px] border-g100 rounded-2xl p-8 text-center mt-12">
        <AlertCircle size={28} className="text-rose-500 mx-auto mb-3" />
        <h2 className="text-base font-semibold text-p900 mb-1">Onboarding unavailable</h2>
        <p className="text-sm text-g600 mb-5">{err}</p>
        <button onClick={() => navigate(isStaff ? '/hr/onboardings' : '/hr/my-onboarding')}
          className="px-4 py-2 bg-p600 text-white rounded-lg text-sm font-medium hover:bg-p700">
          Back
        </button>
      </div>
    )
  }
  if (!onboarding) return null

  const emp = onboarding.employees
  const empName = `${emp?.first_name || ''} ${emp?.last_name || ''}`.trim() || '—'
  const status = onbStatusMeta(onboarding.status)
  const isComplete = onboarding.status === 'completed'

  return (
    <div className="w-full max-w-6xl">
      <button onClick={() => navigate(isStaff ? '/hr/onboardings' : '/hr/my-onboarding')}
        className="text-sm text-g600 hover:text-p700 transition cursor-pointer mb-4 flex items-center gap-1.5">
        <ArrowLeft size={14} /> Back
      </button>

      {showCelebration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 pointer-events-none">
          <div className="bg-white rounded-3xl p-12 shadow-2xl text-center animate-[pop_0.4s_ease-out]">
            <PartyPopper size={64} className="text-p600 mx-auto mb-4 animate-bounce" />
            <h2 className="text-2xl font-bold text-p900 mb-1">Welcome aboard! 🎉</h2>
            <p className="text-sm text-g600">{empName}'s onboarding is complete.</p>
          </div>
          <style>{`@keyframes pop { from { transform: scale(0.8); opacity: 0 } to { transform: scale(1); opacity: 1 } }`}</style>
        </div>
      )}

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
              {isStaff
                ? <Link to={`/hr/directory/${emp?.id}`} className="hover:underline">{empName}</Link>
                : empName}
            </h1>
            <div className="text-sm text-g600 mt-0.5">{emp?.job_title || ''}</div>
            <div className="flex gap-4 text-xs text-g500 mt-2">
              <span><Calendar size={11} className="inline mr-1" />Started {fmtDate(onboarding.start_date)}</span>
              {onboarding.target_completion_date && <span>Target {fmtDate(onboarding.target_completion_date)}</span>}
              {onboarding.completed_date && <span>Completed {fmtDate(onboarding.completed_date)}</span>}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0 justify-end">
          <Show when={['admin']}>
            {!isComplete && (
              <button onClick={completeOnboarding} disabled={busy}
                className="px-4 py-2 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
                {busy ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                Mark complete
              </button>
            )}
            {isComplete && (
              <button onClick={reopenOnboarding} disabled={busy}
                className="px-4 py-2 border-[1.5px] border-g200 bg-white text-g700 rounded-xl text-sm font-medium hover:border-p400 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
                Re-open
              </button>
            )}
          </Show>
        </div>
      </div>

      {/* My pending items callout (if any) */}
      {myItems.length > 0 && !isComplete && (
        <div className="bg-gradient-to-br from-p50 to-white border-2 border-p200 rounded-2xl p-5 mb-6">
          <h3 className="text-sm font-semibold text-p900 mb-2 flex items-center gap-1.5">
            <Sparkles size={16} className="text-p600" />
            You have {myItems.length} item{myItems.length !== 1 ? 's' : ''} assigned to you
          </h3>
          <p className="text-xs text-g600">Tick them off below as you finish.</p>
        </div>
      )}

      {/* Progress */}
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-5 mb-6">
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
          {ONBOARDING_CATEGORIES.map(c => {
            const p = progress.byCat[c.value] || { total: 0, done: 0 }
            const Icon = CAT_ICONS[c.value]
            if (p.total === 0) return null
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

      {err && <Banner kind="error">{err}</Banner>}
      {ok  && <Banner kind="ok">{ok}</Banner>}

      {/* Items by category */}
      <div className="space-y-5">
        {ONBOARDING_CATEGORIES.map(c => {
          const its = grouped[c.value] || []
          if (its.length === 0) return null
          const p = progress.byCat[c.value] || { total: 0, done: 0 }
          const Icon = CAT_ICONS[c.value]
          return (
            <div key={c.value} className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
              <div className={`flex justify-between items-center px-5 py-3 border-b ${c.cls} bg-opacity-50`}>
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
                    canEdit={canEditItem(it)}
                    onUpdate={(patch) => updateItem(it.id, patch)}
                    onEdit={isStaff ? () => setEditingItem(it) : null}
                    busy={busy}
                    locked={isComplete}
                    isMine={it.responsible_employee_id === myEmployeeId}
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

function ChecklistItem({ item, canEdit, onUpdate, onEdit, busy, locked, isMine }) {
  const meta = onbItemStatusMeta(item.status)
  const isDone = item.status !== 'pending'
  const disabled = busy || locked || !canEdit
  return (
    <li className={`px-5 py-3 flex items-center gap-3 ${isDone ? 'bg-g50/40' : isMine ? 'bg-p50/40' : ''}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onUpdate({ status: isDone ? 'pending' : 'completed' })}
        className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition disabled:cursor-not-allowed ${disabled ? '' : 'cursor-pointer'} ${
          isDone ? 'bg-green-500 border-green-500' : 'border-g300 hover:border-p400'
        }`}
        title={locked ? 'Re-open the onboarding to edit' : !canEdit ? 'You cannot edit this item' : ''}
      >
        {isDone && <CheckCircle2 size={12} className="text-white" />}
      </button>

      <div className="flex-1 min-w-0">
        <div className={`text-sm flex items-center gap-2 ${isDone ? 'text-g500 line-through' : 'text-p900 font-medium'} truncate`}>
          {item.item_name}
          {isMine && !isDone && <span className="text-[10px] px-1.5 py-0.5 rounded bg-p600 text-white font-semibold">YOU</span>}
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

      {canEdit && (
        <select
          value={item.status}
          disabled={disabled}
          onChange={e => onUpdate({ status: e.target.value })}
          className="text-xs px-2 py-1 border border-g200 rounded-md bg-white text-g700 cursor-pointer focus:border-p500 outline-none disabled:cursor-not-allowed disabled:opacity-50"
        >
          {ONBOARDING_ITEM_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      )}

      {onEdit && (
        <button onClick={onEdit} disabled={locked}
          className="text-xs text-p600 hover:text-p700 cursor-pointer shrink-0 disabled:opacity-30 disabled:cursor-not-allowed">
          Edit
        </button>
      )}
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
