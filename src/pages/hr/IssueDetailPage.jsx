import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, AlertCircle, AlertTriangle, ShieldAlert, Lock, MessageSquare,
  Save, Loader2, CheckCircle2, User, Eye, EyeOff, Calendar, Tag, Send,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'
import { Show } from '../../components/auth/RoleGuard'
import { ENTITIES, ENTITY_COLORS, labelFor } from '../../lib/hrConstants'
import {
  ISSUE_STATUSES, ISSUE_PRIORITIES, RESOLUTION_TYPES, CONFIDENTIALITY_LEVELS,
  issueTypeLabel, issuePriorityMeta, issueStatusMeta, confidentialityMeta,
  resolutionLabel, isComplianceAutoFlag,
} from '../../lib/issueConstants'

function fmtDate(d) {
  if (!d) return '—'
  const dt = new Date(d)
  return isNaN(dt) ? d : dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function fmtDateTime(d) {
  if (!d) return '—'
  const dt = new Date(d)
  return isNaN(dt) ? d : dt.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function IssueDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const myRole = useAuthStore(s => s.profile?.role) || 'employee'
  const myEmployeeId = useAuthStore(s => s.profile?.id)
  const isStaff = myRole === 'admin' || myRole === 'manager'

  const [issue, setIssue] = useState(null)
  const [notes, setNotes] = useState([])
  const [employees, setEmployees] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [ok, setOk] = useState(null)
  const [newNote, setNewNote] = useState('')
  const [noteVisible, setNoteVisible] = useState(false)

  useEffect(() => { load() }, [id])

  async function load() {
    setLoading(true); setErr(null)
    try {
      const { data: i, error: e1 } = await supabase
        .from('issues')
        .select(`
          *,
          employee:employee_id    ( id, first_name, last_name, full_name_ar, photo_url, entity, division, job_title, email ),
          assignee:assigned_to    ( id, first_name, last_name, photo_url, job_title ),
          reporter:reported_by    ( id, first_name, last_name, photo_url, job_title )
        `)
        .eq('id', id).single()
      if (e1) throw e1
      setIssue(i)

      const { data: ns } = await supabase
        .from('issue_notes')
        .select(`
          *,
          author:author_id ( id, first_name, last_name, photo_url )
        `)
        .eq('issue_id', id)
        .order('created_at', { ascending: true })
      setNotes(ns || [])

      if (isStaff) {
        const { data: emps } = await supabase.from('employees')
          .select('id, first_name, last_name, job_title, role')
          .eq('status', 'active').order('first_name')
        setEmployees(emps || [])
      }
    } catch (e) {
      setErr(e.message || 'Could not load issue')
    } finally {
      setLoading(false)
    }
  }

  async function patchIssue(patch, successMsg = 'Updated.') {
    setBusy(true); setErr(null); setOk(null)
    try {
      // If transitioning to resolved/closed and no resolved_date yet, set it.
      if ((patch.status === 'resolved' || patch.status === 'closed') && !issue.resolved_date) {
        patch.resolved_date = new Date().toISOString()
      }
      const { error } = await supabase.from('issues').update(patch).eq('id', id)
      if (error) throw error
      setOk(successMsg)
      await load()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  async function addNote() {
    if (!newNote.trim()) return
    setBusy(true); setErr(null); setOk(null)
    try {
      const { error } = await supabase.from('issue_notes').insert({
        issue_id: id,
        author_id: myEmployeeId,
        note: newNote.trim(),
        visible_to_employee: noteVisible,
      })
      if (error) throw error
      setNewNote('')
      setNoteVisible(false)
      await load()
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <div className="text-center text-sm text-g400 py-20">Loading…</div>

  if (err && !issue) {
    return (
      <div className="max-w-md mx-auto bg-white border-[1.5px] border-g100 rounded-2xl p-8 text-center mt-12">
        <AlertCircle size={28} className="text-rose-500 mx-auto mb-3" />
        <h2 className="text-base font-semibold text-p900 mb-1">Issue unavailable</h2>
        <p className="text-sm text-g600 mb-5">{err}</p>
        <button onClick={() => navigate('/hr/issues')} className="px-4 py-2 bg-p600 text-white rounded-lg text-sm font-medium hover:bg-p700">Back</button>
      </div>
    )
  }
  if (!issue) return null

  const auto = isComplianceAutoFlag(issue)
  const pm = issuePriorityMeta(issue.priority)
  const sm = issueStatusMeta(issue.status)
  const cm = confidentialityMeta(issue.confidentiality_level)
  const emp = issue.employee
  const empName = emp ? `${emp.first_name || ''} ${emp.last_name || ''}`.trim() : null

  return (
    <div className="w-full max-w-5xl">
      <button onClick={() => navigate('/hr/issues')}
        className="text-sm text-g600 hover:text-p700 transition cursor-pointer mb-4 flex items-center gap-1.5">
        <ArrowLeft size={14} /> Back to issues
      </button>

      {/* Auto-flag banner */}
      {auto && (
        <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 mb-5 flex items-start gap-3">
          <ShieldAlert size={20} className="text-rose-700 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-rose-900">Compliance auto-flag</h3>
            <p className="text-xs text-rose-800 mt-0.5">
              This is a compliance violation in a regulated entity ({labelFor(ENTITIES, issue.entity)}).
              Priority and confidentiality were automatically escalated. Admin-only visibility enforced.
            </p>
          </div>
        </div>
      )}

      {/* Hero */}
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6 mb-6">
        <div className="flex items-start justify-between gap-6 mb-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${sm.cls}`}>{sm.label}</span>
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${pm.cls}`}>{pm.label} priority</span>
              <span className={`text-[11px] px-2 py-0.5 rounded-md font-medium border ${cm.cls}`}>
                <Lock size={10} className="inline mr-0.5" />{cm.label}
              </span>
              <span className="text-[11px] text-g500">{issueTypeLabel(issue.issue_type)}</span>
              {issue.entity && (
                <span className={`text-[11px] px-2 py-0.5 rounded-md font-medium border ${ENTITY_COLORS[issue.entity] || 'bg-g50 text-g600 border-g200'}`}>
                  {labelFor(ENTITIES, issue.entity)}
                </span>
              )}
            </div>
            <h1 className="text-xl font-semibold text-p900 tracking-tight">{issue.subject || '(no subject)'}</h1>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-g500 mt-2">
              <span><Calendar size={11} className="inline mr-1" />Reported {fmtDateTime(issue.reported_date)}</span>
              {issue.reporter && <span>By {`${issue.reporter.first_name || ''} ${issue.reporter.last_name || ''}`.trim()}</span>}
              {issue.resolved_date && <span>Resolved {fmtDate(issue.resolved_date)}</span>}
            </div>
          </div>

          {/* Quick status change for staff */}
          <Show when={['admin','manager']}>
            <div className="shrink-0">
              <select
                value={issue.status}
                disabled={busy}
                onChange={e => patchIssue({ status: e.target.value })}
                className="px-3 py-2 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none cursor-pointer focus:border-p500 focus:ring-3 focus:ring-p600/10 disabled:opacity-50"
              >
                {ISSUE_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
          </Show>
        </div>

        {issue.description && (
          <div className="bg-g50 border border-g100 rounded-lg p-3.5 text-sm text-g700 whitespace-pre-wrap">
            {issue.description}
          </div>
        )}
      </div>

      {err && <Banner kind="error">{err}</Banner>}
      {ok  && <Banner kind="ok">{ok}</Banner>}

      <div className="grid grid-cols-3 gap-6">
        {/* Left: Notes timeline + add note */}
        <div className="col-span-2 space-y-6">
          <Card title={`Case notes (${notes.length})`} icon={<MessageSquare size={16} />}>
            {notes.length === 0 ? (
              <div className="text-xs text-g400 italic">No notes yet.</div>
            ) : (
              <ul className="space-y-3">
                {notes.map(n => (
                  <li key={n.id} className="flex items-start gap-3 pb-3 border-b border-g100 last:border-0 last:pb-0">
                    {n.author?.photo_url
                      ? <img src={n.author.photo_url} alt="" className="w-8 h-8 rounded-full object-cover shrink-0" />
                      : <div className="w-8 h-8 rounded-full bg-p400 text-white flex items-center justify-center text-[10px] font-semibold shrink-0">
                          {((n.author?.first_name?.[0] || '') + (n.author?.last_name?.[0] || '')).toUpperCase() || '??'}
                        </div>}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-sm font-medium text-p900">
                          {`${n.author?.first_name || ''} ${n.author?.last_name || ''}`.trim() || 'Anonymous'}
                        </span>
                        <span className="text-[11px] text-g500">{fmtDateTime(n.created_at)}</span>
                        {n.visible_to_employee
                          ? <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-medium flex items-center gap-1">
                              <Eye size={9} /> Visible to employee
                            </span>
                          : <span className="text-[10px] px-1.5 py-0.5 rounded bg-g50 text-g600 border border-g200 font-medium flex items-center gap-1">
                              <EyeOff size={9} /> Internal
                            </span>}
                      </div>
                      <p className="text-sm text-g700 whitespace-pre-wrap">{n.note}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Add note (admin / manager only — RLS enforces this anyway) */}
          <Show when={['admin','manager']}>
            <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-p900 mb-3 flex items-center gap-1.5">
                <MessageSquare size={16} className="text-p400" /> Add note
              </h3>
              <textarea
                rows={3}
                value={newNote}
                onChange={e => setNewNote(e.target.value)}
                placeholder="Investigation finding, action taken, follow-up note…"
                className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white focus:border-p500 focus:ring-3 focus:ring-p600/10 outline-none resize-y mb-3"
              />
              <div className="flex justify-between items-center">
                <label className="flex items-center gap-2 text-xs text-g700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={noteVisible}
                    onChange={e => setNoteVisible(e.target.checked)}
                    className="w-4 h-4 accent-p600 cursor-pointer"
                  />
                  Make visible to the affected employee
                </label>
                <button
                  onClick={addNote}
                  disabled={busy || !newNote.trim()}
                  className="px-4 py-2 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
                  {busy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Post note
                </button>
              </div>
            </div>
          </Show>

          {/* Resolution panel — admin only when resolving */}
          <Show when={['admin','manager']}>
            <Card title="Resolution" icon={<CheckCircle2 size={16} />}>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <Field label="Resolution type">
                  <select
                    value={issue.resolution_type || ''}
                    disabled={busy}
                    onChange={e => patchIssue({ resolution_type: e.target.value || null })}
                    className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white outline-none cursor-pointer focus:border-p500 focus:ring-3 focus:ring-p600/10">
                    <option value="">—</option>
                    {RESOLUTION_TYPES.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </Field>
                <Field label="Priority">
                  <select
                    value={issue.priority}
                    disabled={busy}
                    onChange={e => patchIssue({ priority: e.target.value })}
                    className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white outline-none cursor-pointer focus:border-p500 focus:ring-3 focus:ring-p600/10">
                    {ISSUE_PRIORITIES.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </Field>
              </div>
              <ResolutionTextarea issue={issue} busy={busy} onSave={(v) => patchIssue({ resolution: v }, 'Resolution updated.')} />
            </Card>
          </Show>
        </div>

        {/* Right: Sidebar */}
        <div className="space-y-6">
          <Card title="People" icon={<User size={16} />}>
            {emp && (
              <div>
                <div className="text-xs text-g500 mb-1.5">Affected employee</div>
                <Link to={`/hr/directory/${emp.id}`} className="flex items-center gap-2 hover:bg-p50 rounded-lg p-1.5 -mx-1.5 transition">
                  {emp.photo_url
                    ? <img src={emp.photo_url} alt="" className="w-8 h-8 rounded-full object-cover" />
                    : <div className="w-8 h-8 rounded-full bg-p600 text-white flex items-center justify-center text-[10px] font-semibold">
                        {((emp.first_name?.[0] || '') + (emp.last_name?.[0] || '')).toUpperCase() || '??'}
                      </div>}
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-p900 truncate">{empName}</div>
                    <div className="text-xs text-g500 truncate">{emp.job_title || ''}</div>
                  </div>
                </Link>
              </div>
            )}

            <div>
              <div className="text-xs text-g500 mb-1.5">Assigned to</div>
              {issue.assignee ? (
                <div className="flex items-center gap-2">
                  {issue.assignee.photo_url
                    ? <img src={issue.assignee.photo_url} alt="" className="w-8 h-8 rounded-full object-cover" />
                    : <div className="w-8 h-8 rounded-full bg-p400 text-white flex items-center justify-center text-[10px] font-semibold">
                        {((issue.assignee.first_name?.[0] || '') + (issue.assignee.last_name?.[0] || '')).toUpperCase() || '??'}
                      </div>}
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-p900 truncate">
                      {`${issue.assignee.first_name || ''} ${issue.assignee.last_name || ''}`.trim()}
                    </div>
                    <div className="text-xs text-g500 truncate">{issue.assignee.job_title || ''}</div>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-g400 italic">Unassigned</div>
              )}

              <Show when={['admin','manager']}>
                <select
                  value={issue.assigned_to || ''}
                  disabled={busy}
                  onChange={e => patchIssue({ assigned_to: e.target.value || null }, 'Assignment updated.')}
                  className="mt-2 w-full px-2 py-1 border border-g200 rounded-md text-xs bg-white outline-none cursor-pointer focus:border-p500">
                  <option value="">— Unassigned —</option>
                  {employees.map(e => (
                    <option key={e.id} value={e.id}>
                      {`${e.first_name || ''} ${e.last_name || ''}`.trim()}{e.job_title ? ` · ${e.job_title}` : ''}
                    </option>
                  ))}
                </select>
              </Show>
            </div>

            {issue.reporter && (
              <div>
                <div className="text-xs text-g500 mb-1.5">Reported by</div>
                <div className="flex items-center gap-2">
                  {issue.reporter.photo_url
                    ? <img src={issue.reporter.photo_url} alt="" className="w-7 h-7 rounded-full object-cover" />
                    : <div className="w-7 h-7 rounded-full bg-g300 text-white flex items-center justify-center text-[10px] font-semibold">
                        {((issue.reporter.first_name?.[0] || '') + (issue.reporter.last_name?.[0] || '')).toUpperCase() || '??'}
                      </div>}
                  <span className="text-sm text-g700 truncate">
                    {`${issue.reporter.first_name || ''} ${issue.reporter.last_name || ''}`.trim()}
                  </span>
                </div>
              </div>
            )}
          </Card>

          <Show when={['admin']}>
            <Card title="Confidentiality" icon={<Lock size={16} />}>
              <p className="text-xs text-g600 mb-3">{cm.desc}</p>
              <select
                value={issue.confidentiality_level}
                disabled={busy}
                onChange={e => patchIssue({ confidentiality_level: e.target.value }, 'Confidentiality updated.')}
                className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white outline-none cursor-pointer focus:border-p500 focus:ring-3 focus:ring-p600/10">
                {CONFIDENTIALITY_LEVELS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </Card>
          </Show>

          <Card title="Timeline" icon={<Tag size={16} />}>
            <Field label="Reported"  value={fmtDateTime(issue.reported_date)} />
            <Field label="Resolved"  value={fmtDateTime(issue.resolved_date)} />
            <Field label="Type"      value={issueTypeLabel(issue.issue_type)} />
            {issue.resolution_type && <Field label="Resolution" value={resolutionLabel(issue.resolution_type)} />}
          </Card>
        </div>
      </div>
    </div>
  )
}

function ResolutionTextarea({ issue, busy, onSave }) {
  const [val, setVal] = useState(issue.resolution || '')
  useEffect(() => { setVal(issue.resolution || '') }, [issue.id])
  const dirty = (val || '') !== (issue.resolution || '')
  return (
    <div>
      <textarea
        rows={3}
        value={val}
        onChange={e => setVal(e.target.value)}
        placeholder="Outcome, decisions, actions taken…"
        className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white focus:border-p500 focus:ring-3 focus:ring-p600/10 outline-none resize-y mb-2"
      />
      <button
        onClick={() => onSave(val || null)}
        disabled={busy || !dirty}
        className="px-3 py-1.5 bg-p600 text-white rounded-lg text-xs font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
        <Save size={12} /> Save resolution
      </button>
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

function Field({ label, value, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-g500 mb-1.5">{label}</span>
      {children || <div className="text-sm text-p900 font-medium">{value || <span className="text-g400 font-normal">—</span>}</div>}
    </label>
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
