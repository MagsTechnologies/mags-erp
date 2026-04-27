import { useEffect, useState, useRef } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, Download, Send, CheckCircle2, AlertCircle, Upload, FileText,
  ShieldCheck, X, Trash2, Loader2, Eye, RotateCcw,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'
import { Show } from '../../components/auth/RoleGuard'
import {
  docStatusCls, docStatusLabel, docTypeLabel, daysUntilDoc,
} from '../../lib/documentConstants'

function fmtDate(d) {
  if (!d) return '—'
  const dt = new Date(d)
  if (isNaN(dt)) return d
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function fmtDateTime(d) {
  if (!d) return '—'
  const dt = new Date(d)
  if (isNaN(dt)) return d
  return dt.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function DocumentDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const myEmployeeId = useAuthStore(s => s.profile?.id)
  const myRole       = useAuthStore(s => s.profile?.role) || 'employee'

  const [doc, setDoc] = useState(null)
  const [template, setTemplate] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [ok, setOk] = useState(null)
  const [pendingFile, setPendingFile] = useState(null)
  const [signConfirm, setSignConfirm] = useState(false)
  const fileRef = useRef(null)

  useEffect(() => { load() }, [id])

  async function load() {
    setLoading(true); setErr(null)
    try {
      const { data, error } = await supabase
        .from('employee_documents')
        .select(`
          *,
          employees:employee_id ( id, first_name, last_name, photo_url, entity, job_title, email )
        `)
        .eq('id', id)
        .single()
      if (error) throw error
      setDoc(data)

      // Mark as viewed if employee is opening their own un-viewed doc.
      if (
        data.status === 'sent'
        && data.employee_id === myEmployeeId
        && !data.viewed_date
      ) {
        await supabase
          .from('employee_documents')
          .update({ status: 'viewed', viewed_date: new Date().toISOString() })
          .eq('id', id)
      }

      if (data.template_id) {
        const { data: t } = await supabase.from('document_templates')
          .select('id, name, description, template_file_url, expiry_months, is_required')
          .eq('id', data.template_id).single()
        setTemplate(t)
      }
    } catch (e) {
      setErr(e.message || 'Could not load document')
      setDoc(null)
    } finally {
      setLoading(false)
    }
  }

  async function downloadFile(path) {
    if (!path) return
    setBusy(true)
    try {
      const bucket = path.includes('/') ? 'employee-documents' : 'employee-documents'
      const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 60)
      if (error) throw error
      window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
    } catch (e) {
      setErr('Download failed: ' + e.message)
    } finally {
      setBusy(false)
    }
  }

  async function sendDoc() {
    setBusy(true); setErr(null); setOk(null)
    try {
      const { error } = await supabase.from('employee_documents').update({
        status: 'sent', sent_date: new Date().toISOString(),
      }).eq('id', id)
      if (error) throw error
      setOk('Marked as sent.')
      await load()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  async function revokeDoc() {
    if (!confirm('Revoke this document? The employee will no longer see it as pending.')) return
    setBusy(true); setErr(null); setOk(null)
    try {
      const { error } = await supabase.from('employee_documents').update({ status: 'revoked' }).eq('id', id)
      if (error) throw error
      setOk('Revoked.')
      await load()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  async function reopenDoc() {
    setBusy(true); setErr(null); setOk(null)
    try {
      const { error } = await supabase.from('employee_documents').update({
        status: 'not_sent', sent_date: null, viewed_date: null, signed_date: null, signed_file_url: null,
      }).eq('id', id)
      if (error) throw error
      setOk('Re-opened. Send again when ready.')
      await load()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  function pickFile() { fileRef.current?.click() }
  function onFileChange(e) {
    const f = e.target.files?.[0]
    if (!f) return
    if (f.type !== 'application/pdf') { setErr('Only PDF files are accepted.'); return }
    if (f.size > 25 * 1024 * 1024)    { setErr('Max file size is 25 MB.');    return }
    setErr(null); setPendingFile(f)
  }

  async function uploadSignedFile() {
    if (!pendingFile) return null
    const safe = pendingFile.name.replace(/[^A-Za-z0-9._-]/g, '_')
    const path = `${doc.employee_id}/${doc.id}/${Date.now()}_${safe}`
    const { error } = await supabase.storage.from('employee-documents').upload(path, pendingFile, {
      cacheControl: '3600', contentType: 'application/pdf', upsert: false,
    })
    if (error) throw error
    return path
  }

  async function signNow() {
    if (!signConfirm) { setErr('You must check the attestation box to sign.'); return }
    setBusy(true); setErr(null); setOk(null)
    try {
      let uploadedPath = null
      if (pendingFile) uploadedPath = await uploadSignedFile()
      const expiry = template?.expiry_months
        ? new Date(Date.now() + template.expiry_months * 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
        : doc.expiry_date

      const { error } = await supabase.from('employee_documents').update({
        status: 'signed',
        signed_date: new Date().toISOString(),
        signed_file_url: uploadedPath || doc.signed_file_url,
        expiry_date: expiry,
      }).eq('id', id)
      if (error) throw error
      setOk('Signed and recorded.')
      setPendingFile(null)
      setSignConfirm(false)
      await load()
    } catch (e) {
      setErr(e.message || 'Sign failed')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <div className="text-center text-sm text-g400 py-20">Loading…</div>

  if (err && !doc) {
    return (
      <div className="max-w-md mx-auto bg-white border-[1.5px] border-g100 rounded-2xl p-8 text-center mt-12">
        <AlertCircle size={28} className="text-rose-500 mx-auto mb-3" />
        <h2 className="text-base font-semibold text-p900 mb-1">Document unavailable</h2>
        <p className="text-sm text-g600 mb-5">{err}</p>
        <button onClick={() => navigate('/hr/documents')} className="px-4 py-2 bg-p600 text-white rounded-lg text-sm font-medium hover:bg-p700">
          Back to documents
        </button>
      </div>
    )
  }

  if (!doc) return null

  const emp = doc.employees
  const empName = `${emp?.first_name || ''} ${emp?.last_name || ''}`.trim() || '—'
  const isOwnDoc = doc.employee_id === myEmployeeId
  const days = doc.expiry_date ? daysUntilDoc(doc.expiry_date) : null
  const expiringSoon  = doc.status === 'signed' && days != null && days >= 0 && days <= 30
  const expiredVisually = doc.status === 'expired' || (doc.status === 'signed' && days != null && days < 0)

  // Employee can sign if it's their doc and it's currently sent/viewed.
  const canSign = isOwnDoc && (doc.status === 'sent' || doc.status === 'viewed')

  return (
    <div className="w-full max-w-5xl">
      <button
        onClick={() => navigate('/hr/documents')}
        className="text-sm text-g600 hover:text-p700 transition cursor-pointer mb-4 flex items-center gap-1.5"
      >
        <ArrowLeft size={14} /> Back to documents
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
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${docStatusCls(doc.status)}`}>
                {docStatusLabel(doc.status)}
              </span>
              <span className="text-[11px] text-g500">v{doc.version}</span>
              <span className="text-[11px] text-g500">{docTypeLabel(doc.document_type)}</span>
            </div>
            <h1 className="text-xl font-semibold text-p900 tracking-tight truncate">{doc.document_name}</h1>
            <div className="text-sm text-g600 mt-0.5">
              <Link to={`/hr/directory/${emp?.id}`} className="text-p600 hover:underline">{empName}</Link>
              {emp?.job_title && <> · {emp.job_title}</>}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0 justify-end">
          {doc.signed_file_url && (
            <button onClick={() => downloadFile(doc.signed_file_url)} disabled={busy}
              className="px-4 py-2 border-[1.5px] border-g200 bg-white text-p700 rounded-xl text-sm font-medium hover:border-p400 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
              <Download size={14} /> Download signed
            </button>
          )}
          {template?.template_file_url && (
            <button onClick={() => downloadFile(template.template_file_url)} disabled={busy}
              className="px-4 py-2 border-[1.5px] border-g200 bg-white text-g700 rounded-xl text-sm font-medium hover:border-p400 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
              <FileText size={14} /> Template
            </button>
          )}

          <Show when={['admin']}>
            {doc.status === 'not_sent' && (
              <button onClick={sendDoc} disabled={busy}
                className="px-4 py-2 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
                <Send size={14} /> Send to employee
              </button>
            )}
            {(doc.status === 'sent' || doc.status === 'viewed') && (
              <button onClick={revokeDoc} disabled={busy}
                className="px-4 py-2 border-[1.5px] border-rose-200 bg-white text-rose-700 rounded-xl text-sm font-medium hover:bg-rose-50 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
                <Trash2 size={14} /> Revoke
              </button>
            )}
            {(doc.status === 'signed' || doc.status === 'expired' || doc.status === 'revoked') && (
              <button onClick={reopenDoc} disabled={busy}
                className="px-4 py-2 border-[1.5px] border-g200 bg-white text-g700 rounded-xl text-sm font-medium hover:border-p400 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
                <RotateCcw size={14} /> Re-open
              </button>
            )}
          </Show>
        </div>
      </div>

      {/* Status alerts */}
      {expiringSoon && (
        <Banner kind="warn">This document expires in <strong>{days} day{days !== 1 ? 's' : ''}</strong> ({fmtDate(doc.expiry_date)}).</Banner>
      )}
      {expiredVisually && (
        <Banner kind="error">This document has <strong>expired</strong>. A renewal is required.</Banner>
      )}

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 space-y-6">
          {/* Sign panel — visible to the employee whose doc this is */}
          {canSign && (
            <div className="bg-gradient-to-br from-p50 to-white border-2 border-p200 rounded-2xl p-6">
              <h3 className="text-base font-semibold text-p900 mb-2 flex items-center gap-2">
                <ShieldCheck size={18} className="text-p600" /> Acknowledge & Sign
              </h3>
              <p className="text-sm text-g700 mb-4">
                By signing below you confirm you have read, understood and agree to be bound by this document.
                This electronic acknowledgment has the same legal effect as a written signature.
              </p>

              <input ref={fileRef} type="file" accept="application/pdf" onChange={onFileChange} className="hidden" />
              <div className="flex items-center gap-3 mb-4 flex-wrap">
                <button type="button" onClick={pickFile}
                  className="px-4 py-2 border-[1.5px] border-g200 bg-white text-p700 rounded-xl text-sm font-medium hover:border-p400 transition cursor-pointer flex items-center gap-1.5">
                  <Upload size={14} /> {pendingFile ? 'Replace counter-signed PDF' : 'Attach counter-signed PDF (optional)'}
                </button>
                {pendingFile && (
                  <div className="flex items-center gap-2 text-sm text-g700 bg-white border border-g200 px-3 py-1.5 rounded-lg">
                    <FileText size={14} className="text-p500" />
                    <span className="truncate max-w-[260px]">{pendingFile.name}</span>
                    <button type="button" onClick={() => setPendingFile(null)} className="text-g500 hover:text-rose-600 cursor-pointer">
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer mb-4">
                <input
                  type="checkbox"
                  checked={signConfirm}
                  onChange={e => setSignConfirm(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-p600 cursor-pointer"
                />
                <span className="text-sm text-g700">
                  I confirm that I am <strong>{empName}</strong> and that I am willingly signing this document.
                </span>
              </label>

              <button
                onClick={signNow}
                disabled={busy || !signConfirm}
                className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {busy ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                Sign now
              </button>
            </div>
          )}

          {err && <Banner kind="error">{err}</Banner>}
          {ok  && <Banner kind="ok">{ok}</Banner>}

          <Card title="Document timeline" icon={<Eye size={16} />}>
            <Timeline items={[
              { label: 'Created',  when: doc.created_at,  done: true },
              { label: 'Sent',     when: doc.sent_date,   done: !!doc.sent_date },
              { label: 'Viewed',   when: doc.viewed_date, done: !!doc.viewed_date },
              { label: 'Signed',   when: doc.signed_date, done: !!doc.signed_date },
            ]} />
          </Card>

          {doc.notes && (
            <Card title="Notes">
              <p className="text-sm text-g700 whitespace-pre-wrap">{doc.notes}</p>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card title="Details">
            <Field label="Type"     value={docTypeLabel(doc.document_type)} />
            <Field label="Version"  value={`v${doc.version}`} />
            <Field label="Required" value={template?.is_required === false ? 'No' : 'Yes'} />
            <Field label="Sent"     value={fmtDateTime(doc.sent_date)} />
            <Field label="Viewed"   value={fmtDateTime(doc.viewed_date)} />
            <Field label="Signed"   value={fmtDateTime(doc.signed_date)} />
            <Field label="Expiry"   value={fmtDate(doc.expiry_date)} />
          </Card>

          {template?.description && (
            <Card title="About this document">
              <p className="text-sm text-g700">{template.description}</p>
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
      {title && (
        <h3 className="text-sm font-semibold text-p900 mb-4 flex items-center gap-1.5">
          {icon && <span className="text-p400">{icon}</span>}{title}
        </h3>
      )}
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
    : kind === 'ok'
      ? 'bg-green-50 text-green-700 border-green-200'
      : 'bg-rose-50 text-rose-700 border-rose-200'
  return (
    <div className={`flex items-start gap-2 text-sm px-3.5 py-2.5 rounded-lg border mb-5 ${cls}`}>
      <AlertCircle size={14} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </div>
  )
}

function Timeline({ items }) {
  return (
    <ol className="space-y-3">
      {items.map((it, i) => (
        <li key={i} className="flex items-start gap-3">
          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold mt-0.5 shrink-0 ${
            it.done ? 'bg-p600 text-white' : 'bg-g100 text-g400'
          }`}>{i + 1}</div>
          <div className="flex-1">
            <div className={`text-sm font-medium ${it.done ? 'text-p900' : 'text-g500'}`}>{it.label}</div>
            <div className="text-xs text-g500">{it.done ? fmtDateTime(it.when) : 'Pending'}</div>
          </div>
        </li>
      ))}
    </ol>
  )
}
