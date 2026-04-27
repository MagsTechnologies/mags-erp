import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Sparkles, ArrowRight, ListChecks, Calendar, AlertCircle } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'
import { onbStatusMeta } from '../../lib/onboardingConstants'

function fmtDate(d) {
  if (!d) return '—'
  const dt = new Date(d)
  return isNaN(dt) ? d : dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function MyOnboardingPage() {
  const myEmployeeId = useAuthStore(s => s.profile?.id)
  const myFirstName  = useAuthStore(s => s.profile?.first_name) || 'there'
  const navigate     = useNavigate()
  const [ob, setOb] = useState(null)
  const [items, setItems] = useState([])
  const [assigned, setAssigned] = useState([])    // items assigned to me on others' onboardings
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState(null)

  useEffect(() => {
    if (myEmployeeId) load()
  }, [myEmployeeId])

  async function load() {
    setLoading(true); setErr(null)
    try {
      const { data: own } = await supabase
        .from('onboardings')
        .select('id, status, start_date, target_completion_date, completed_date')
        .eq('employee_id', myEmployeeId)
        .maybeSingle()
      setOb(own || null)

      if (own) {
        const { data: ownItems } = await supabase
          .from('onboarding_items')
          .select('id, category, item_name, status, completion_date, sort_order')
          .eq('onboarding_id', own.id)
          .order('category').order('sort_order')
        setItems(ownItems || [])
      } else {
        setItems([])
      }

      const { data: mine } = await supabase
        .from('onboarding_items')
        .select(`
          id, category, item_name, status, onboarding_id,
          onboarding:onboarding_id (
            id, employee_id,
            employees:employee_id ( first_name, last_name, photo_url, job_title )
          )
        `)
        .eq('responsible_employee_id', myEmployeeId)
        .eq('status', 'pending')
      setAssigned((mine || []).filter(i => i.onboarding?.employee_id !== myEmployeeId))
    } catch (e) {
      setErr(e.message)
    } finally {
      setLoading(false)
    }
  }

  if (!myEmployeeId) return <Navigate to="/home" replace />
  if (loading) return <div className="text-center text-sm text-g400 py-20">Loading…</div>

  const total   = items.length
  const done    = items.filter(i => i.status !== 'pending').length
  const pct     = total > 0 ? Math.round((done / total) * 100) : 0
  const status  = ob ? onbStatusMeta(ob.status) : null

  return (
    <div className="w-full max-w-4xl">
      <h1 className="text-2xl font-semibold text-p900 tracking-tight flex items-center gap-2 mb-2">
        <Sparkles size={22} className="text-p400" /> My Onboarding
      </h1>
      <p className="text-sm text-g600 mb-7">
        Hey {myFirstName} — here's everything we need from you to get started.
      </p>

      {err && (
        <div className="bg-rose-50 text-rose-700 border border-rose-200 px-3.5 py-2.5 rounded-lg text-sm mb-5 flex items-center gap-2">
          <AlertCircle size={14} />{err}
        </div>
      )}

      {/* Own onboarding */}
      {ob ? (
        <div className="bg-gradient-to-br from-p50 via-white to-white border-[1.5px] border-p200 rounded-2xl p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className={`inline-block text-[11px] px-2 py-0.5 rounded-full font-medium border mb-2 ${status.cls}`}>
                {status.label}
              </div>
              <h2 className="text-lg font-semibold text-p900">Your onboarding journey</h2>
              <div className="text-xs text-g500 mt-1 flex gap-3">
                <span><Calendar size={11} className="inline mr-1" />Started {fmtDate(ob.start_date)}</span>
                {ob.target_completion_date && <span>Target {fmtDate(ob.target_completion_date)}</span>}
              </div>
            </div>
            <button onClick={() => navigate(`/hr/onboardings/${ob.id}`)}
              className="px-4 py-2 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5">
              Open checklist <ArrowRight size={14} />
            </button>
          </div>

          <div className="flex justify-between items-center text-xs text-g600 mb-2">
            <span>Progress</span>
            <span className="tabular-nums font-medium">{done} of {total} complete · {pct}%</span>
          </div>
          <div className="h-2.5 bg-white rounded-full overflow-hidden border border-p100">
            <div
              className={`h-full rounded-full transition-all ${pct === 100 ? 'bg-green-500' : pct >= 50 ? 'bg-p500' : 'bg-amber-500'}`}
              style={{ width: `${pct}%` }}
            />
          </div>

          {pct === 100 && ob.status !== 'completed' && (
            <div className="mt-4 text-sm text-p700 bg-p100 px-3 py-2 rounded-lg">
              All your items are done — HR will mark this complete shortly. 🎉
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-8 text-center mb-6">
          <Sparkles size={32} className="text-g300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-p900 mb-1">No active onboarding</h3>
          <p className="text-sm text-g600">You're not currently in an onboarding flow. If you're new, ask HR to initiate one.</p>
        </div>
      )}

      {/* Items assigned to me on other people's onboardings */}
      {assigned.length > 0 && (
        <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6">
          <h2 className="text-base font-semibold text-p900 mb-1 flex items-center gap-2">
            <ListChecks size={18} className="text-p400" />
            Tasks assigned to you ({assigned.length})
          </h2>
          <p className="text-xs text-g500 mb-4">Onboarding items where you're the responsible person.</p>
          <ul className="divide-y divide-g100">
            {assigned.map(it => {
              const emp = it.onboarding?.employees
              return (
                <li
                  key={it.id}
                  onClick={() => navigate(`/hr/onboardings/${it.onboarding_id}`)}
                  className="py-3 flex items-center gap-3 hover:bg-p50/40 cursor-pointer rounded-lg px-2 transition"
                >
                  {emp?.photo_url
                    ? <img src={emp.photo_url} alt="" className="w-8 h-8 rounded-full object-cover" />
                    : <div className="w-8 h-8 rounded-full bg-p600 text-white flex items-center justify-center text-[11px] font-semibold">
                        {((emp?.first_name?.[0] || '') + (emp?.last_name?.[0] || '')).toUpperCase() || '??'}
                      </div>}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-p900 truncate">{it.item_name}</div>
                    <div className="text-xs text-g500 truncate">
                      For {`${emp?.first_name || ''} ${emp?.last_name || ''}`.trim()}{emp?.job_title ? ` · ${emp.job_title}` : ''}
                    </div>
                  </div>
                  <span className="text-[11px] uppercase tracking-wider text-g400 shrink-0">{it.category}</span>
                  <ArrowRight size={14} className="text-g400 shrink-0" />
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
