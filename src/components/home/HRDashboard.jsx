import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Users, Sparkles, ShieldCheck, FileSignature, AlertTriangle, LogOut,
  ShieldAlert, ArrowRight, CheckCircle2, Inbox, ListChecks,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'

const OPEN_ISSUE_STATUSES = ['open','investigating','action_taken','escalated']

// Each card is a tile: icon + label + value + accent + link.
function Tile({ icon: Icon, label, value, sub, accent = 'p', to, alert }) {
  const accents = {
    p:     'text-p600 bg-p50',
    blue:  'text-blue-600 bg-blue-50',
    green: 'text-green-600 bg-green-50',
    amber: 'text-amber-600 bg-amber-50',
    rose:  'text-rose-600 bg-rose-50',
  }
  return (
    <Link
      to={to}
      className={`group bg-white border-[1.5px] rounded-2xl p-4 hover:shadow-md transition flex flex-col gap-3 ${alert ? 'border-rose-200' : 'border-g100 hover:border-p300'}`}
    >
      <div className="flex items-center justify-between">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${accents[accent]}`}>
          <Icon size={18} />
        </div>
        <ArrowRight size={14} className="text-g300 group-hover:text-p500 transition" />
      </div>
      <div>
        <div className="text-3xl font-bold text-p900 tracking-tight tabular-nums">{value ?? '—'}</div>
        <div className="text-xs text-g500 mt-0.5">{label}</div>
        {sub && <div className="text-[11px] text-g400 mt-1">{sub}</div>}
      </div>
    </Link>
  )
}

function Skeleton() {
  return (
    <div className="grid grid-cols-4 gap-3 mb-7">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-[112px] bg-white border-[1.5px] border-g100 rounded-2xl animate-pulse" />
      ))}
    </div>
  )
}

export default function HRDashboard() {
  const profile = useAuthStore(s => s.profile)
  const employeeId = profile?.id
  const role = profile?.role || 'employee'
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!employeeId) { setLoading(false); return }
    if (role === 'admin')      loadAdmin()
    else if (role === 'manager') loadManager()
    else                          loadEmployee()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeId, role])

  async function loadAdmin() {
    setLoading(true)
    try {
      // Run independent counts in parallel.
      const today = new Date()
      const in30  = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      const todayStr = today.toISOString().slice(0, 10)

      const [emp, issues, docs, contracts, onb, clr, compliance] = await Promise.all([
        supabase.from('employees').select('id', { count: 'exact', head: true }).eq('status', 'active'),
        supabase.from('issues').select('id, priority', { count: 'exact' }).in('status', OPEN_ISSUE_STATUSES),
        supabase.from('employee_documents').select('id', { count: 'exact', head: true }).in('status', ['sent','viewed']),
        supabase.from('contracts').select('id', { count: 'exact', head: true }).eq('status', 'active').lte('end_date', in30).gte('end_date', todayStr),
        supabase.from('onboardings').select('id', { count: 'exact', head: true }).eq('status', 'in_progress'),
        supabase.from('clearances').select('id', { count: 'exact', head: true }).eq('status', 'in_progress'),
        supabase.from('issues').select('id', { count: 'exact', head: true })
          .eq('issue_type', 'compliance_violation')
          .in('entity', ['zlend','bsds','juva'])
          .in('status', OPEN_ISSUE_STATUSES),
      ])

      const issueRows = issues.data || []
      const critical = issueRows.filter(r => r.priority === 'critical').length

      setData({
        employees: emp.count ?? 0,
        issuesOpen: issues.count ?? 0,
        issuesCritical: critical,
        docsPending: docs.count ?? 0,
        contractsExpiring: contracts.count ?? 0,
        onboardings: onb.count ?? 0,
        clearances: clr.count ?? 0,
        complianceAlerts: compliance.count ?? 0,
      })
    } catch (e) {
      console.warn('admin dashboard load failed', e.message)
      setData({})
    } finally {
      setLoading(false)
    }
  }

  async function loadManager() {
    setLoading(true)
    try {
      const { data: reports } = await supabase
        .from('employees')
        .select('id, first_name, last_name, photo_url, status')
        .eq('manager_id', employeeId)

      const reportIds = (reports || []).map(r => r.id)

      const [issues, docs, items, ownIssues] = await Promise.all([
        // Issues affecting my direct reports
        reportIds.length > 0
          ? supabase.from('issues').select('id', { count: 'exact', head: true })
              .in('employee_id', reportIds).in('status', OPEN_ISSUE_STATUSES)
          : Promise.resolve({ count: 0 }),
        // Pending docs across my direct reports
        reportIds.length > 0
          ? supabase.from('employee_documents').select('id', { count: 'exact', head: true })
              .in('employee_id', reportIds).in('status', ['sent','viewed'])
          : Promise.resolve({ count: 0 }),
        // Onboarding items assigned to me on others
        supabase.from('onboarding_items').select('id', { count: 'exact', head: true })
          .eq('responsible_employee_id', employeeId).eq('status', 'pending'),
        // Issues assigned to me
        supabase.from('issues').select('id', { count: 'exact', head: true })
          .eq('assigned_to', employeeId).in('status', OPEN_ISSUE_STATUSES),
      ])

      setData({
        reports: (reports || []).slice(0, 6),
        reportsCount: reportIds.length,
        teamIssues: issues.count ?? 0,
        teamPendingDocs: docs.count ?? 0,
        myAssignedItems: items.count ?? 0,
        myAssignedIssues: ownIssues.count ?? 0,
      })
    } catch (e) {
      console.warn('manager dashboard load failed', e.message)
      setData({})
    } finally {
      setLoading(false)
    }
  }

  async function loadEmployee() {
    setLoading(true)
    try {
      const todayStr = new Date().toISOString().slice(0, 10)

      const [docs, ob, obItemsAll, items, issues, contract] = await Promise.all([
        // My docs awaiting signature
        supabase.from('employee_documents')
          .select('id, document_name', { count: 'exact' })
          .eq('employee_id', employeeId).in('status', ['sent','viewed']),
        // My active onboarding
        supabase.from('onboardings')
          .select('id, status, target_completion_date')
          .eq('employee_id', employeeId).maybeSingle(),
        // Items so we can compute progress
        null, // placeholder filled below
        // Items assigned to me on others
        supabase.from('onboarding_items').select('id', { count: 'exact', head: true })
          .eq('responsible_employee_id', employeeId).eq('status', 'pending'),
        // Issues I reported (still open)
        supabase.from('issues').select('id', { count: 'exact', head: true })
          .eq('reported_by', employeeId).in('status', OPEN_ISSUE_STATUSES),
        // My active contract — soonest end
        supabase.from('contracts')
          .select('id, end_date, title, contract_type')
          .eq('employee_id', employeeId).eq('status', 'active')
          .order('end_date', { ascending: true, nullsFirst: false })
          .limit(1).maybeSingle(),
      ])

      // Onboarding progress
      let progress = null
      if (ob.data?.id) {
        const { data: its } = await supabase
          .from('onboarding_items').select('status').eq('onboarding_id', ob.data.id)
        const total = (its || []).length
        const done  = (its || []).filter(i => i.status !== 'pending').length
        progress = { total, done, pct: total > 0 ? Math.round((done / total) * 100) : 0 }
      }

      // Contract end-date warning
      let contractDays = null
      if (contract?.data?.end_date) {
        contractDays = Math.ceil((new Date(contract.data.end_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
      }

      setData({
        docsPending: docs.count ?? 0,
        docsList: (docs.data || []).slice(0, 3),
        onboarding: ob.data,
        onboardingProgress: progress,
        myAssignedItems: items.count ?? 0,
        myOpenIssues: issues.count ?? 0,
        contract: contract?.data,
        contractDays,
      })
    } catch (e) {
      console.warn('employee dashboard load failed', e.message)
      setData({})
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <Skeleton />
  if (!data || !employeeId) return null

  if (role === 'admin')   return <AdminDashboard d={data} />
  if (role === 'manager') return <ManagerDashboard d={data} />
  return <EmployeeDashboard d={data} />
}

function AdminDashboard({ d }) {
  return (
    <div className="mb-7">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-base font-semibold text-p900 flex items-center gap-2">
            <ListChecks size={16} className="text-p400" /> Today
          </h2>
          <p className="text-xs text-g500 mt-0.5">Company-wide HR health</p>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3">
        <Tile icon={Users}          label="Active employees" value={d.employees}
              to="/hr/directory" accent="p" />
        <Tile icon={Sparkles}       label="Active onboardings" value={d.onboardings}
              to="/hr/onboardings" accent="amber" />
        <Tile icon={LogOut}         label="Active clearances" value={d.clearances}
              to="/hr/clearances" accent="amber" />
        <Tile icon={FileSignature}  label="Contracts expiring 30d" value={d.contractsExpiring}
              to="/hr/contracts" accent="amber" alert={d.contractsExpiring > 0} />
        <Tile icon={ShieldCheck}    label="Documents pending" value={d.docsPending}
              to="/hr/documents" accent="blue" />
        <Tile icon={AlertTriangle}  label="Open issues"
              value={d.issuesOpen} sub={d.issuesCritical > 0 ? `${d.issuesCritical} critical` : null}
              to="/hr/issues" accent="rose" alert={d.issuesCritical > 0} />
        <Tile icon={ShieldAlert}    label="Compliance alerts" value={d.complianceAlerts}
              to="/hr/issues?type=compliance_violation" accent="rose"
              alert={d.complianceAlerts > 0} />
        <Tile icon={Inbox}          label="My notifications" value="View"
              to="/hr/notifications" accent="p" />
      </div>
    </div>
  )
}

function ManagerDashboard({ d }) {
  return (
    <div className="mb-7">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-semibold text-p900 flex items-center gap-2">
          <ListChecks size={16} className="text-p400" /> My Team
        </h2>
      </div>

      <div className="grid grid-cols-4 gap-3 mb-4">
        <Tile icon={Users}         label="Direct reports" value={d.reportsCount}
              to="/hr/directory" accent="p" />
        <Tile icon={AlertTriangle} label="Issues assigned to me" value={d.myAssignedIssues}
              to="/hr/issues" accent="rose" alert={d.myAssignedIssues > 0} />
        <Tile icon={ShieldCheck}   label="Team docs pending" value={d.teamPendingDocs}
              to="/hr/documents" accent="blue" />
        <Tile icon={ListChecks}    label="Tasks assigned to me" value={d.myAssignedItems}
              to="/hr/my-onboarding" accent="amber" alert={d.myAssignedItems > 0} />
      </div>

      {d.reports?.length > 0 && (
        <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-5">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-semibold text-p900">Your team</h3>
            <Link to="/hr/directory" className="text-xs text-p600 hover:text-p700">View all</Link>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {d.reports.map(r => (
              <Link key={r.id} to={`/hr/directory/${r.id}`}
                className="flex items-center gap-2 p-2 rounded-lg hover:bg-p50 transition min-w-0">
                {r.photo_url
                  ? <img src={r.photo_url} alt="" className="w-8 h-8 rounded-full object-cover" />
                  : <div className="w-8 h-8 rounded-full bg-p400 text-white flex items-center justify-center text-[10px] font-semibold shrink-0">
                      {((r.first_name?.[0] || '') + (r.last_name?.[0] || '')).toUpperCase() || '??'}
                    </div>}
                <span className="text-sm text-p900 font-medium truncate">{`${r.first_name || ''} ${r.last_name || ''}`.trim()}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function EmployeeDashboard({ d }) {
  const hasAnything =
    d.docsPending > 0 || d.onboarding || d.myAssignedItems > 0
    || d.myOpenIssues > 0 || (d.contractDays != null && d.contractDays <= 60)

  if (!hasAnything) return null

  return (
    <div className="mb-7">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-semibold text-p900 flex items-center gap-2">
          <ListChecks size={16} className="text-p400" /> For you
        </h2>
      </div>

      <div className="grid grid-cols-4 gap-3">
        {d.onboarding && (
          <Link to={`/hr/onboardings/${d.onboarding.id}`}
            className="bg-gradient-to-br from-p50 to-white border-[1.5px] border-p200 rounded-2xl p-4 hover:shadow-md transition group">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-p600 bg-white">
                <Sparkles size={18} />
              </div>
              <ArrowRight size={14} className="text-g300 group-hover:text-p500 transition" />
            </div>
            <div className="text-3xl font-bold text-p900 tabular-nums">
              {d.onboardingProgress?.pct ?? 0}<span className="text-base text-g500">%</span>
            </div>
            <div className="text-xs text-g500 mt-0.5">Onboarding progress</div>
            {d.onboardingProgress && (
              <div className="h-1.5 bg-white rounded-full overflow-hidden mt-2 border border-p100">
                <div className="h-full bg-p500 rounded-full transition-all"
                  style={{ width: `${d.onboardingProgress.pct}%` }} />
              </div>
            )}
          </Link>
        )}

        {d.docsPending > 0 && (
          <Tile icon={ShieldCheck} label="Documents to sign" value={d.docsPending}
            sub={d.docsList?.[0]?.document_name}
            to="/hr/documents" accent="blue" alert />
        )}

        {d.myAssignedItems > 0 && (
          <Tile icon={ListChecks} label="Tasks assigned to you" value={d.myAssignedItems}
            to="/hr/my-onboarding" accent="amber" alert />
        )}

        {d.myOpenIssues > 0 && (
          <Tile icon={AlertTriangle} label="Open issues you reported" value={d.myOpenIssues}
            to="/hr/my-issues" accent="rose" />
        )}

        {d.contract && d.contractDays != null && d.contractDays <= 60 && d.contractDays >= 0 && (
          <Link to={`/hr/contracts/${d.contract.id}`}
            className="bg-amber-50 border-[1.5px] border-amber-200 rounded-2xl p-4 hover:shadow-md transition group">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-amber-600 bg-white">
                <FileSignature size={18} />
              </div>
              <ArrowRight size={14} className="text-amber-400 group-hover:text-amber-600 transition" />
            </div>
            <div className="text-3xl font-bold text-amber-800 tabular-nums">{d.contractDays}<span className="text-base text-amber-600">d</span></div>
            <div className="text-xs text-amber-700 mt-0.5">Until contract ends</div>
            <div className="text-[11px] text-amber-600 mt-0.5 truncate">{d.contract.title || d.contract.contract_type}</div>
          </Link>
        )}
      </div>
    </div>
  )
}
