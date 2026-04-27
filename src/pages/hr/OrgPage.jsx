import { useEffect, useState } from 'react'
import { Network, Search, Download, UserPlus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

const DEPT_META = {
  executive: { label: 'Executive', cls: 'bg-p100 text-p700' },
  technology: { label: 'Technology', cls: 'bg-blue-50 text-blue-700' },
  legal: { label: 'Legal', cls: 'bg-amber-50 text-amber-800' },
  finance: { label: 'Finance', cls: 'bg-green-50 text-green-700' },
  sales: { label: 'Sales', cls: 'bg-rose-50 text-rose-700' },
  operations: { label: 'Operations', cls: 'bg-p100 text-p700' },
}

const AVATAR_CLS = {
  'c-level': 'w-[50px] h-[50px] bg-p800 text-[15px]',
  senior: 'w-11 h-11 bg-p500 text-sm',
  junior: 'w-11 h-11 bg-p300 text-p800 text-sm',
}

function levelFromRole(role) {
  const r = (role || '').toLowerCase()
  if (/\b(c[eo]o|cfo|cto|chief|founder)\b/.test(r) || r.includes('officer')) return 'c-level'
  if (r.includes('senior') || r.includes('lead') || r.includes('manager') || r.includes('head')) return 'senior'
  return 'junior'
}

function deptKey(name) {
  return (name || '').toLowerCase().split(/\s|&/)[0] || 'operations'
}

function buildTree(rows) {
  if (!rows || rows.length === 0) return null
  const byId = new Map()
  rows.forEach(r => {
    const name = `${r.first_name || ''} ${r.last_name || ''}`.trim()
    byId.set(r.id, {
      id: r.id,
      name,
      initials: ((r.first_name?.[0] || '') + (r.last_name?.[0] || '')).toUpperCase() || '??',
      role: r.job_title || '',
      dept: deptKey(r.department),
      level: levelFromRole(r.job_title),
      online: false,
      reports: [],
    })
  })
  let root = null
  rows.forEach(r => {
    const node = byId.get(r.id)
    if (r.manager_id && byId.has(r.manager_id)) {
      byId.get(r.manager_id).reports.push(node)
    } else if (!root) {
      root = node
    }
  })
  return root
}

function flatten(node) {
  if (!node) return []
  let arr = [node]
  ;(node.reports || []).forEach(r => { arr = arr.concat(flatten(r)) })
  return arr
}

function nodeVisible(p, search, filter) {
  const matchDept = filter === 'all' || p.dept === filter
  const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.role.toLowerCase().includes(search.toLowerCase())
  return matchDept && matchSearch
}

function subtreeVisible(p, search, filter) {
  if (nodeVisible(p, search, filter)) return true
  return (p.reports || []).some(r => subtreeVisible(r, search, filter))
}

function PersonCard({ person, onClick }) {
  const dept = DEPT_META[person.dept] || { label: person.dept || '—', cls: 'bg-gray-100 text-gray-600' }
  const avatarCls = AVATAR_CLS[person.level] || AVATAR_CLS.junior
  const isClevel = person.level === 'c-level'
  return (
    <div onClick={() => onClick?.(person)}
      className={`bg-white border-[1.5px] rounded-2xl p-4 w-[172px] transition cursor-pointer relative overflow-hidden group hover:border-p300 hover:shadow-lg hover:shadow-p600/12 hover:-translate-y-0.5 ${isClevel ? 'border-p300 bg-gradient-to-br from-white to-p50' : 'border-g200'}`}>
      <div className={`absolute top-0 left-0 right-0 h-[3px] bg-p500 ${isClevel ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} transition`} />
      <div className={`rounded-full text-white flex items-center justify-center font-semibold mx-auto mb-2.5 relative ${avatarCls}`}>
        {person.initials}
        {person.online && <div className="absolute bottom-0.5 right-0.5 w-[11px] h-[11px] bg-green-500 rounded-full border-2 border-white" />}
      </div>
      <div className="text-sm font-semibold text-p900 text-center mb-0.5 truncate">{person.name}</div>
      <div className="text-[11.5px] text-g600 text-center leading-snug mb-2">{person.role}</div>
      <div className="text-center"><span className={`inline-block text-[11px] px-2 py-0.5 rounded-full font-medium ${dept.cls}`}>{dept.label}</span></div>
    </div>
  )
}

function OrgNode({ person, search, filter, onClick }) {
  if (!subtreeVisible(person, search, filter)) return null
  const visReports = (person.reports || []).filter(r => subtreeVisible(r, search, filter))
  return (
    <div className="flex flex-col items-center">
      {nodeVisible(person, search, filter) && <PersonCard person={person} onClick={onClick} />}
      {visReports.length > 0 && nodeVisible(person, search, filter) && <div className="w-0.5 h-7 bg-p300 mx-auto" />}
      {visReports.length > 0 && (
        <div className="flex justify-center gap-5">
          {visReports.map(child => (
            <div key={child.id} className="flex flex-col items-center">
              {nodeVisible(person, search, filter) && <div className="w-0.5 h-7 bg-p300" />}
              <OrgNode person={child} search={search} filter={filter} onClick={onClick} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function OrgPage() {
  const [org, setOrg] = useState(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [selected, setSelected] = useState(null)
  const navigate = useNavigate()

  useEffect(() => { loadOrg() }, [])

  async function loadOrg() {
    setLoading(true)
    try {
      const { data, error } = await supabase.rpc('get_org_tree')
      if (error) throw error
      setOrg(buildTree(data || []))
    } catch {
      setOrg(null)
    } finally {
      setLoading(false)
    }
  }

  function exportCsv() {
    if (!org) return
    const rows = [['Name', 'Role', 'Department', 'Manager']]
    function walk(n, mgr) {
      rows.push([n.name, n.role, n.dept, mgr || ''])
      ;(n.reports || []).forEach(r => walk(r, n.name))
    }
    walk(org, '')
    const csv = rows.map(r => r.map(v => `"${(v || '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = 'org-chart.csv'; a.click()
  }

  const all = org ? flatten(org) : []
  const departments = Array.from(new Set(all.map(p => p.dept))).filter(Boolean)
  const techCount = all.filter(p => p.dept === 'technology').length

  return (
    <div className="w-full">
      <div className="flex justify-between items-start mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight flex items-center gap-2">
            <Network size={22} className="text-p400" /> Organisation Structure
          </h1>
          <p className="text-sm text-g600 mt-1">{all.length} team member{all.length !== 1 ? 's' : ''} across {departments.length} department{departments.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex gap-2.5">
          <button onClick={exportCsv} disabled={!org} className="px-4 py-2.5 border-[1.5px] border-g200 bg-white text-g600 rounded-xl text-sm font-medium hover:border-p300 hover:text-p600 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"><Download size={14} /> Export CSV</button>
          <button onClick={() => navigate('/admin')} className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5"><UserPlus size={14} /> Add Member</button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Staff', val: all.length, sub: 'Active' },
          { label: 'Technology', val: techCount, sub: 'Tech team' },
          { label: 'Departments', val: departments.length, sub: 'Active' },
          { label: 'Open Roles', val: 0, sub: 'Add via Admin' },
        ].map((s, i) => (
          <div key={i} className="bg-white border-[1.5px] border-g100 rounded-2xl p-5">
            <div className="text-xs text-g400 font-medium uppercase tracking-wider mb-2">{s.label}</div>
            <div className="text-3xl font-bold text-p900 tracking-tight">{s.val}</div>
            <div className="text-xs text-p500 mt-1 font-medium">{s.sub}</div>
          </div>
        ))}
      </div>

      <div className="flex gap-3 mb-7 items-center flex-wrap">
        <div className="relative">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-g400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or role..."
            className="pl-9 pr-4 py-2 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none w-[260px] focus:border-p500 focus:ring-3 focus:ring-p600/10 placeholder:text-g400" />
        </div>
        {['all', ...departments].map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3.5 py-1.5 border-[1.5px] rounded-full text-sm cursor-pointer transition ${filter === f ? 'border-p500 bg-p100 text-p700' : 'border-g200 bg-white text-g600 hover:border-p500'}`}>
            {f === 'all' ? 'All' : (DEPT_META[f]?.label || f.charAt(0).toUpperCase() + f.slice(1))}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto bg-white rounded-3xl border-[1.5px] border-g100 p-8">
        {loading ? (
          <div className="text-center text-sm text-g400 py-20">Loading org chart...</div>
        ) : org ? (
          <div className="flex flex-col items-center pb-5 min-w-[860px]">
            <OrgNode person={org} search={search} filter={filter} onClick={setSelected} />
          </div>
        ) : (
          <div className="text-center py-20">
            <Network size={40} className="text-g200 mx-auto mb-2" />
            <div className="text-sm font-medium text-p900 mb-1">No employees yet</div>
            <div className="text-xs text-g400">Add employees via Admin → Users to see the org chart.</div>
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end" onClick={() => setSelected(null)}>
          <div className="absolute inset-0 bg-black/10" />
          <div className="relative w-[320px] bg-white border-l border-g100 p-8 overflow-y-auto shadow-2xl" onClick={e => e.stopPropagation()}
            style={{ animation: 'slideIn 0.2s ease-out' }}>
            <button onClick={() => setSelected(null)} className="absolute top-5 right-5 w-8 h-8 rounded-full bg-g100 flex items-center justify-center text-g600 hover:bg-g200 cursor-pointer text-lg">&times;</button>
            <div className="w-[72px] h-[72px] rounded-full bg-p600 text-white flex items-center justify-center text-xl font-semibold mx-auto mb-4">{selected.initials}</div>
            <div className="text-xl font-semibold text-center text-p900 mb-1">{selected.name}</div>
            <div className="text-sm text-g600 text-center mb-5">{selected.role}</div>
            <div className="text-center mb-4"><span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${DEPT_META[selected.dept]?.cls || 'bg-gray-100 text-gray-600'}`}>{DEPT_META[selected.dept]?.label || selected.dept}</span></div>
            <div className="border-t border-g100 pt-5 mt-5">
              <div className="text-xs font-semibold text-g400 uppercase tracking-wider mb-3">Details</div>
              {[
                ['Department', DEPT_META[selected.dept]?.label || selected.dept],
                ['Direct reports', (selected.reports || []).length],
              ].map(([l, v], i) => (
                <div key={i} className="flex justify-between py-2 text-sm border-b border-g100 last:border-0">
                  <span className="text-g600">{l}</span><span className="font-medium text-p900">{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <style>{`@keyframes slideIn { from { transform: translateX(100%); } to { transform: translateX(0); } }`}</style>
    </div>
  )
}
