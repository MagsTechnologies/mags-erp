import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, Plus, ArrowRight, Inbox } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'
import {
  issueTypeLabel, issuePriorityMeta, issueStatusMeta,
} from '../../lib/issueConstants'

function fmtDate(d) {
  if (!d) return '—'
  const dt = new Date(d)
  return isNaN(dt) ? d : dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function MyIssuesPage() {
  const myEmployeeId = useAuthStore(s => s.profile?.id)
  const navigate = useNavigate()
  const [reported, setReported] = useState([])
  const [aboutMe, setAboutMe]   = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { if (myEmployeeId) load() }, [myEmployeeId])

  async function load() {
    setLoading(true)
    try {
      // RLS already filters to: standard-confidentiality issues that the employee
      // either reported or are the subject of.
      const [{ data: rep }, { data: about }] = await Promise.all([
        supabase.from('issues')
          .select('id, subject, issue_type, priority, status, reported_date, confidentiality_level')
          .eq('reported_by', myEmployeeId)
          .order('reported_date', { ascending: false }),
        supabase.from('issues')
          .select('id, subject, issue_type, priority, status, reported_date, confidentiality_level')
          .eq('employee_id', myEmployeeId)
          .order('reported_date', { ascending: false }),
      ])
      setReported(rep || [])
      setAboutMe((about || []).filter(i => !rep?.some(r => r.id === i.id)))
    } catch (e) {
      console.error('my issues load failed', e)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full max-w-4xl">
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight flex items-center gap-2">
            <AlertTriangle size={22} className="text-p400" /> My Issues
          </h1>
          <p className="text-sm text-g600 mt-1">
            Cases you reported and standard-visibility cases that involve you.
          </p>
        </div>
        <button onClick={() => navigate('/hr/issues/new')}
          className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5">
          <Plus size={14} /> Report new
        </button>
      </div>

      {loading ? (
        <div className="text-center text-sm text-g400 py-20">Loading…</div>
      ) : (
        <>
          <Section title={`Reported by you (${reported.length})`} items={reported} navigate={navigate} emptyText="You haven't reported any issues yet." />
          <Section title={`Open about you (${aboutMe.length})`}     items={aboutMe}  navigate={navigate} emptyText="No open issues affect you." />
        </>
      )}
    </div>
  )
}

function Section({ title, items, navigate, emptyText }) {
  return (
    <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-5 mb-5">
      <h2 className="text-sm font-semibold text-p900 mb-3">{title}</h2>
      {items.length === 0 ? (
        <div className="text-center text-xs text-g400 italic py-6 flex flex-col items-center gap-2">
          <Inbox size={20} className="text-g300" />
          {emptyText}
        </div>
      ) : (
        <ul className="divide-y divide-g100">
          {items.map(r => {
            const pm = issuePriorityMeta(r.priority)
            const sm = issueStatusMeta(r.status)
            return (
              <li key={r.id}
                onClick={() => navigate(`/hr/issues/${r.id}`)}
                className="py-3 flex items-center gap-3 hover:bg-p50/40 cursor-pointer rounded-lg px-2 transition">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-p900 truncate">{r.subject || '(no subject)'}</div>
                  <div className="text-[11px] text-g500 mt-0.5">{issueTypeLabel(r.issue_type)} · reported {fmtDate(r.reported_date)}</div>
                </div>
                <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${pm.cls} shrink-0`}>{pm.label}</span>
                <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${sm.cls} shrink-0`}>{sm.label}</span>
                <ArrowRight size={14} className="text-g400 shrink-0" />
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
