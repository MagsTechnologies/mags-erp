import { useEffect, useState, Fragment } from 'react'
import { useLocation } from 'react-router-dom'
import Sidebar from '../components/layout/Sidebar'
import { supabase } from '../lib/supabase'
import { Users, Building2, ShieldCheck, Settings, FileText, Plus, X, Search, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react'
import JsonDiff from '../components/audit/JsonDiff'
import RoleGuard from '../components/auth/RoleGuard'

const ADMIN_SIDEBAR = [
  { text: 'Users & Roles', to: '/admin', end: true, icon: <Users size={16} /> },
  { text: 'Company', to: '/admin/company', icon: <Building2 size={16} /> },
  { text: 'Permissions', to: '/admin/permissions', icon: <ShieldCheck size={16} /> },
  { divider: true },
  { label: 'System' },
  { text: 'Settings', to: '/admin/settings', icon: <Settings size={16} /> },
  { text: 'Audit Log', to: '/admin/audit', icon: <FileText size={16} /> },
]

const STATUS_CLS = {
  active: 'bg-green-50 text-green-700',
  on_leave: 'bg-blue-50 text-blue-700',
  terminated: 'bg-red-50 text-red-700',
  probation: 'bg-amber-50 text-amber-700',
}

function UsersView() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', job_title: '', salary: 0, department_id: '' })
  const [departments, setDepartments] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => { load(); loadDepts() }, [])

  async function load() {
    setLoading(true)
    try {
      const { data, error } = await supabase.from('employees').select('*, departments(name)').order('first_name')
      if (error) throw error
      setUsers(data || [])
    } catch (err) {
      console.error(err); setUsers([])
    } finally { setLoading(false) }
  }

  async function loadDepts() {
    try { const { data } = await supabase.from('departments').select('id, name').order('name'); setDepartments(data || []) } catch {}
  }

  function startAdd() {
    setEditingUser(null)
    setForm({ first_name: '', last_name: '', email: '', job_title: '', salary: 0, department_id: '' })
    setShowModal(true)
  }
  function startEdit(u) {
    setEditingUser(u)
    setForm({
      first_name: u.first_name || '', last_name: u.last_name || '',
      email: u.email || '', job_title: u.job_title || '',
      salary: Number(u.salary || 0), department_id: u.department_id || '',
    })
    setShowModal(true)
  }

  async function save() {
    setError('')
    if (!form.first_name.trim() || !form.last_name.trim() || !form.email.trim() || !form.job_title.trim()) {
      setError('First name, last name, email and job title are required.')
      return
    }
    setSaving(true)
    try {
      const payload = { ...form, department_id: form.department_id || null, salary: Number(form.salary) }
      if (editingUser) {
        const { error } = await supabase.from('employees').update(payload).eq('id', editingUser.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('employees').insert({ ...payload, status: 'active', hire_date: new Date().toISOString().slice(0, 10) })
        if (error) throw error
      }
      setShowModal(false); load()
    } catch (err) {
      setError(err.message || 'Save failed')
    } finally { setSaving(false) }
  }

  const filtered = users.filter(u => {
    if (!search) return true
    const q = search.toLowerCase()
    return `${u.first_name} ${u.last_name}`.toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q) || (u.job_title || '').toLowerCase().includes(q)
  })

  return (
    <div>
      <div className="flex justify-between items-start mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight">Users & Roles</h1>
          <p className="text-sm text-g600 mt-1">{users.length} employee{users.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={startAdd} className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5">
          <Plus size={14} /> Add User
        </button>
      </div>

      <div className="mb-5 relative w-[320px]">
        <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-g400" />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, email, title..." className="w-full pl-9 pr-4 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white text-p900 outline-none focus:border-p400 placeholder:text-g400" />
      </div>

      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-g100 bg-g50">
              {['Name', 'Email', 'Title', 'Department', 'Status', ''].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-g400 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map(u => {
              const initials = ((u.first_name?.[0] || '') + (u.last_name?.[0] || '')).toUpperCase() || '??'
              return (
                <tr key={u.id} className="border-b border-g100 last:border-0 hover:bg-p50/30 transition">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-p600 text-white flex items-center justify-center text-xs font-semibold shrink-0">{initials}</div>
                      <span className="text-sm font-medium text-p900">{u.first_name} {u.last_name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-p600">{u.email}</td>
                  <td className="px-4 py-3 text-sm text-g600">{u.job_title}</td>
                  <td className="px-4 py-3 text-sm text-g600">{u.departments?.name || '—'}</td>
                  <td className="px-4 py-3"><span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_CLS[u.status] || 'bg-gray-100 text-gray-600'}`}>{(u.status || '').replace('_', ' ')}</span></td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => startEdit(u)} className="text-g400 hover:text-p600 text-sm cursor-pointer">Edit</button>
                  </td>
                </tr>
              )
            })}
            {!loading && filtered.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-g400">No employees yet. Add the first one.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-p900/40 z-50 flex items-center justify-center p-4" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-p900">{editingUser ? 'Edit Employee' : 'Add Employee'}</h2>
              <button onClick={() => setShowModal(false)} className="text-g400 hover:text-p900 cursor-pointer"><X size={20} /></button>
            </div>
            {error && <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{error}</div>}
            {!editingUser && (
              <div className="mb-4 px-4 py-3 bg-p50 border border-p100 rounded-xl text-xs text-p700">
                Creates an employee record. Invite the user to sign up separately via Supabase Auth so their login links to this record (match by email).
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              {[
                ['first_name', 'First name *'], ['last_name', 'Last name *'],
                ['email', 'Email *'], ['job_title', 'Job title *'],
                ['salary', 'Salary (JOD)'],
              ].map(([k, l]) => (
                <div key={k} className={k === 'email' || k === 'job_title' ? 'col-span-2' : ''}>
                  <label className="block text-[11px] font-semibold text-g400 uppercase tracking-wider mb-1.5">{l}</label>
                  <input type={k === 'salary' ? 'number' : k === 'email' ? 'email' : 'text'} value={form[k] ?? ''} onChange={e => setForm(f => ({ ...f, [k]: k === 'salary' ? Number(e.target.value) : e.target.value }))}
                    className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 text-p900" />
                </div>
              ))}
              <div className="col-span-2">
                <label className="block text-[11px] font-semibold text-g400 uppercase tracking-wider mb-1.5">Department</label>
                <select value={form.department_id} onChange={e => setForm(f => ({ ...f, department_id: e.target.value }))} className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 text-p900 bg-white">
                  <option value="">— None —</option>
                  {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
            </div>
            <div className="flex gap-2.5 justify-end mt-5">
              <button onClick={() => setShowModal(false)} className="px-5 py-2.5 border-[1.5px] border-g200 bg-white rounded-lg text-sm text-g600 cursor-pointer hover:border-p300">Cancel</button>
              <button onClick={save} disabled={saving} className="px-5 py-2.5 bg-p600 text-white rounded-lg text-sm font-medium cursor-pointer hover:bg-p700 disabled:opacity-50">{saving ? 'Saving...' : editingUser ? 'Save Changes' : 'Add Employee'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function CompanyView() {
  const [form, setForm] = useState({
    name: 'MAGS Group', legal_name: '', tax_id: '', email: '', phone: '',
    website: '', address_line1: '', city: '', country: 'Jordan',
    currency: 'JOD', work_day_start: '09:00', work_day_end: '17:00',
  })
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { load() }, [])

  async function load() {
    try {
      const { data, error } = await supabase.from('company_settings').select('*').eq('id', 1).single()
      if (!error && data) setForm(f => ({ ...f, ...data }))
    } catch {}
  }

  async function save() {
    setSaving(true); setError(''); setSaved(false)
    try {
      const { error } = await supabase.from('company_settings').upsert({ id: 1, ...form }, { onConflict: 'id' })
      if (error) throw error
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (err) {
      setError(err.message)
    } finally { setSaving(false) }
  }

  const fields = [
    ['name', 'Company Name'], ['legal_name', 'Legal Name'],
    ['tax_id', 'Tax ID'], ['website', 'Website'],
    ['email', 'Email'], ['phone', 'Phone'],
    ['address_line1', 'Address'], ['city', 'City'],
    ['country', 'Country'], ['currency', 'Currency'],
    ['work_day_start', 'Work Day Start'], ['work_day_end', 'Work Day End'],
  ]

  return (
    <div>
      <h1 className="text-2xl font-semibold text-p900 tracking-tight mb-1">Company</h1>
      <p className="text-sm text-g600 mb-8">Company profile and working hours</p>
      {error && <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{error}</div>}
      {saved && <div className="mb-4 px-4 py-3 bg-green-50 border border-green-200 rounded-xl text-sm text-green-700">Saved!</div>}
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6">
        <div className="grid grid-cols-2 gap-4">
          {fields.map(([k, l]) => (
            <div key={k}>
              <label className="block text-xs font-semibold text-g400 uppercase tracking-wider mb-1.5">{l}</label>
              <input type={k.startsWith('work_day') ? 'time' : 'text'} value={form[k] ?? ''} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} className="w-full px-3.5 py-2.5 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 text-p900" />
            </div>
          ))}
        </div>
        <button onClick={save} disabled={saving} className="mt-5 px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer disabled:opacity-50">{saving ? 'Saving...' : 'Save Changes'}</button>
      </div>
    </div>
  )
}

const AUDIT_ACTIONS = ['create','update','delete','status_change','sign','upload','download']
const AUDIT_TABLES  = [
  'employees','contracts','employee_documents','issues',
  'clearances','clearance_items','onboardings','onboarding_items',
]

const ACTION_CLS = {
  create:        'bg-green-50 text-green-700 border-green-200',
  update:        'bg-blue-50 text-blue-700 border-blue-200',
  status_change: 'bg-purple-50 text-purple-700 border-purple-200',
  delete:        'bg-rose-50 text-rose-700 border-rose-200',
  sign:          'bg-p100 text-p700 border-p200',
  upload:        'bg-amber-50 text-amber-700 border-amber-200',
  download:      'bg-g50 text-g600 border-g200',
}

const RECORD_LINK = {
  employees:           id => `/hr/directory/${id}`,
  contracts:           id => `/hr/contracts/${id}`,
  employee_documents:  id => `/hr/documents/${id}`,
  issues:              id => `/hr/issues/${id}`,
  clearances:          id => `/hr/clearances/${id}`,
  onboardings:         id => `/hr/onboardings/${id}`,
}

function AuditView() {
  return (
    <RoleGuard roles={['admin']}>
      <AuditInner />
    </RoleGuard>
  )
}

function AuditInner() {
  const [logs, setLogs] = useState([])
  const [employees, setEmployees] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [err, setErr] = useState(null)

  const [tableFilter, setTableFilter] = useState('')
  const [actionFilter, setActionFilter] = useState('')
  const [actorFilter, setActorFilter] = useState('')
  const [recordSearch, setRecordSearch] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo]   = useState('')
  const [expanded, setExpanded] = useState(new Set())

  useEffect(() => { load(true) }, [tableFilter, actionFilter, actorFilter, from, to])

  async function load(initial = false) {
    if (initial) setLoading(true); else setRefreshing(true)
    setErr(null)
    try {
      let q = supabase
        .from('audit_logs')
        .select(`
          id, action, table_name, record_id, old_values, new_values, created_at,
          actor:actor_id ( id, first_name, last_name, photo_url, email, job_title )
        `)
        .order('created_at', { ascending: false })
        .limit(200)

      if (tableFilter)  q = q.eq('table_name', tableFilter)
      if (actionFilter) q = q.eq('action',     actionFilter)
      if (actorFilter)  q = q.eq('actor_id',   actorFilter)
      if (from)         q = q.gte('created_at', new Date(from).toISOString())
      if (to)           q = q.lte('created_at', new Date(to + 'T23:59:59').toISOString())

      const { data, error } = await q
      if (error) throw error
      setLogs(data || [])
    } catch (e) {
      setErr(e.message)
      setLogs([])
    } finally {
      setLoading(false); setRefreshing(false)
    }
  }

  useEffect(() => {
    supabase.from('employees')
      .select('id, first_name, last_name, role')
      .in('role', ['admin','manager'])
      .order('first_name')
      .then(({ data }) => setEmployees(data || []))
  }, [])

  function toggleRow(id) {
    setExpanded(s => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id); else n.add(id)
      return n
    })
  }

  const filtered = logs.filter(l => {
    if (!recordSearch.trim()) return true
    const q = recordSearch.trim().toLowerCase()
    return (l.record_id || '').toLowerCase().includes(q)
  })

  return (
    <div>
      <div className="flex justify-between items-start mb-1">
        <h1 className="text-2xl font-semibold text-p900 tracking-tight">Audit Log</h1>
        <button onClick={() => load(false)} disabled={refreshing}
          className="px-3 py-1.5 border-[1.5px] border-g200 bg-white text-g700 rounded-lg text-xs font-medium hover:border-p400 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50">
          <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>
      <p className="text-sm text-g600 mb-6">
        {filtered.length}{filtered.length === 200 ? '+' : ''} event{filtered.length !== 1 ? 's' : ''} captured by triggers on the HR system tables.
      </p>

      {err && (
        <div className="mb-4 px-4 py-3 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-700">{err}</div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-5 items-center">
        <div className="relative">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-g400" />
          <input value={recordSearch} onChange={e => setRecordSearch(e.target.value)} placeholder="Record ID…"
            className="pl-9 pr-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white text-p900 outline-none w-[220px] focus:border-p400 placeholder:text-g400" />
        </div>
        <select value={tableFilter} onChange={e => setTableFilter(e.target.value)}
          className="px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white outline-none cursor-pointer focus:border-p400">
          <option value="">All tables</option>
          {AUDIT_TABLES.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        <select value={actionFilter} onChange={e => setActionFilter(e.target.value)}
          className="px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white outline-none cursor-pointer focus:border-p400">
          <option value="">All actions</option>
          {AUDIT_ACTIONS.map(a => <option key={a} value={a}>{a}</option>)}
        </select>
        <select value={actorFilter} onChange={e => setActorFilter(e.target.value)}
          className="px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white outline-none cursor-pointer focus:border-p400 max-w-[220px]">
          <option value="">All actors</option>
          {employees.map(e => (
            <option key={e.id} value={e.id}>{`${e.first_name || ''} ${e.last_name || ''}`.trim()}</option>
          ))}
        </select>
        <input type="date" value={from} onChange={e => setFrom(e.target.value)}
          className="px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white outline-none focus:border-p400" />
        <span className="text-xs text-g400">to</span>
        <input type="date" value={to} onChange={e => setTo(e.target.value)}
          className="px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm bg-white outline-none focus:border-p400" />
        {(tableFilter || actionFilter || actorFilter || from || to || recordSearch) && (
          <button onClick={() => { setTableFilter(''); setActionFilter(''); setActorFilter(''); setFrom(''); setTo(''); setRecordSearch('') }}
            className="text-xs text-p600 hover:text-p700 cursor-pointer ml-1">Clear</button>
        )}
      </div>

      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-g100 bg-g50">
              <th className="px-4 py-3 text-left text-[11px] uppercase tracking-wider text-g500 font-semibold">When</th>
              <th className="px-4 py-3 text-left text-[11px] uppercase tracking-wider text-g500 font-semibold">Actor</th>
              <th className="px-4 py-3 text-left text-[11px] uppercase tracking-wider text-g500 font-semibold">Action</th>
              <th className="px-4 py-3 text-left text-[11px] uppercase tracking-wider text-g500 font-semibold">Table</th>
              <th className="px-4 py-3 text-left text-[11px] uppercase tracking-wider text-g500 font-semibold">Record</th>
              <th className="px-4 py-3 text-left text-[11px] uppercase tracking-wider text-g500 font-semibold w-12"></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-g400">Loading…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-g400">
                {logs.length === 0 ? 'No audit entries yet — this fills up as people interact with HR records.' : 'No matches for the current filters.'}
              </td></tr>
            ) : filtered.map(l => {
              const open = expanded.has(l.id)
              const actor = l.actor
              const actorName = actor ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() : null
              const link = RECORD_LINK[l.table_name]?.(l.record_id)
              return (
                <Fragment key={l.id}>
                  <tr onClick={() => toggleRow(l.id)} className="border-b border-g100 last:border-0 hover:bg-p50/40 cursor-pointer transition">
                    <td className="px-4 py-3 text-xs text-g500 whitespace-nowrap">
                      {new Date(l.created_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="px-4 py-3">
                      {actor ? (
                        <div className="flex items-center gap-2 min-w-0">
                          {actor.photo_url
                            ? <img src={actor.photo_url} alt="" className="w-7 h-7 rounded-full object-cover" />
                            : <div className="w-7 h-7 rounded-full bg-p400 text-white flex items-center justify-center text-[10px] font-semibold shrink-0">
                                {((actor.first_name?.[0] || '') + (actor.last_name?.[0] || '')).toUpperCase() || '??'}
                              </div>}
                          <span className="text-sm text-p900 truncate">{actorName}</span>
                        </div>
                      ) : <span className="text-xs text-g400 italic">system</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${ACTION_CLS[l.action] || 'bg-g50 text-g600 border-g200'}`}>
                        {l.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-g600">{l.table_name}</td>
                    <td className="px-4 py-3 text-xs">
                      {link ? (
                        <a href={link} onClick={e => e.stopPropagation()} className="font-mono text-p600 hover:underline">
                          {l.record_id ? String(l.record_id).slice(0, 8) : '—'}
                        </a>
                      ) : (
                        <span className="font-mono text-g500">{l.record_id ? String(l.record_id).slice(0, 8) : '—'}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-g400">
                      {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </td>
                  </tr>
                  {open && (
                    <tr className="border-b border-g100">
                      <td colSpan={6} className="bg-g50 px-6 py-4">
                        <div className="grid grid-cols-3 gap-4 text-xs mb-3">
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-g400 font-semibold mb-1">Full timestamp</div>
                            <div className="text-p900 font-mono">{new Date(l.created_at).toISOString()}</div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-g400 font-semibold mb-1">Record ID</div>
                            <div className="text-p900 font-mono break-all">{l.record_id || '—'}</div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-g400 font-semibold mb-1">Actor email</div>
                            <div className="text-p900">{actor?.email || <span className="italic text-g400">—</span>}</div>
                          </div>
                        </div>
                        <JsonDiff oldValues={l.old_values} newValues={l.new_values} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function SettingsView() {
  const [settings, setSettings] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const { data, error } = await supabase.from('app_settings').select('*').order('key')
      if (error) throw error
      setSettings(data || [])
    } catch (err) {
      console.error(err); setSettings([])
    } finally { setLoading(false) }
  }

  async function toggle(key, currentValue) {
    const next = !(currentValue === true || currentValue === 'true')
    await supabase.from('app_settings').update({ value: next }).eq('key', key)
    load()
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-p900 tracking-tight mb-8">Settings</h1>
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6">
        <h3 className="text-base font-semibold text-p900 mb-4">Portal Settings</h3>
        {!loading && settings.length === 0 && <div className="text-sm text-g400 py-4">No settings configured yet. Run the 001 migration to seed defaults.</div>}
        {settings.map(s => {
          const isBool = typeof s.value === 'boolean' || s.value === 'true' || s.value === 'false'
          const on = s.value === true || s.value === 'true'
          return (
            <div key={s.key} className="flex justify-between items-center py-3 border-b border-g100 last:border-0">
              <div>
                <div className="text-sm font-medium text-p900">{s.key.replace(/_/g, ' ')}</div>
                <div className="text-xs text-g400 mt-0.5">{s.description || '—'}</div>
              </div>
              {isBool ? (
                <button onClick={() => toggle(s.key, s.value)} className="relative inline-block w-11 h-6 cursor-pointer">
                  <div className={`w-11 h-6 rounded-full transition ${on ? 'bg-p600' : 'bg-g200'}`} />
                  <div className={`absolute top-[3px] w-[18px] h-[18px] bg-white rounded-full transition ${on ? 'left-[24px]' : 'left-[3px]'}`} />
                </button>
              ) : (
                <span className="text-xs text-g400 font-mono">{JSON.stringify(s.value)}</span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function PermissionsView() {
  const [roles, setRoles] = useState([])
  const [permissions, setPermissions] = useState([])
  const [rolePerms, setRolePerms] = useState(new Set())
  const [loading, setLoading] = useState(true)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const [r, p, rp] = await Promise.all([
        supabase.from('roles').select('*').order('name'),
        supabase.from('permissions').select('*').order('module, code'),
        supabase.from('role_permissions').select('*'),
      ])
      setRoles(r.data || []); setPermissions(p.data || [])
      setRolePerms(new Set((rp.data || []).map(x => `${x.role_id}::${x.permission_id}`)))
    } catch (err) {
      console.error(err)
    } finally { setLoading(false) }
  }

  async function toggle(roleId, permissionId) {
    const key = `${roleId}::${permissionId}`
    const has = rolePerms.has(key)
    try {
      if (has) {
        await supabase.from('role_permissions').delete().eq('role_id', roleId).eq('permission_id', permissionId)
      } else {
        await supabase.from('role_permissions').insert({ role_id: roleId, permission_id: permissionId })
      }
      load()
    } catch (err) { console.error(err) }
  }

  if (loading) return <div className="text-center py-20 text-g400">Loading...</div>
  if (roles.length === 0 || permissions.length === 0) {
    return (
      <div>
        <h1 className="text-2xl font-semibold text-p900 tracking-tight mb-1">Permissions</h1>
        <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-10 text-center mt-6">
          <ShieldCheck size={40} className="text-g200 mx-auto mb-2" />
          <div className="text-sm font-medium text-p900 mb-1">No roles/permissions seeded yet</div>
          <div className="text-xs text-g400">Run `INSERT INTO roles(name)...` and `INSERT INTO permissions(code, module)...` via Supabase SQL editor.</div>
        </div>
      </div>
    )
  }

  // Group permissions by module
  const byModule = permissions.reduce((acc, p) => {
    acc[p.module] = acc[p.module] || []
    acc[p.module].push(p)
    return acc
  }, {})

  return (
    <div>
      <h1 className="text-2xl font-semibold text-p900 tracking-tight mb-1">Permissions</h1>
      <p className="text-sm text-g600 mb-6">{permissions.length} permissions × {roles.length} roles</p>
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-g100 bg-g50">
              <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider sticky left-0 bg-g50">Permission</th>
              {roles.map(r => <th key={r.id} className="px-3 py-3 text-center text-xs font-semibold text-g400 uppercase tracking-wider">{r.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {Object.entries(byModule).map(([module, perms]) => (
              <>
                <tr key={`m-${module}`}><td colSpan={roles.length + 1} className="px-4 py-2 text-[11px] font-semibold text-g400 uppercase tracking-wider bg-g50/50">{module}</td></tr>
                {perms.map(p => (
                  <tr key={p.id} className="border-b border-g100 last:border-0">
                    <td className="px-4 py-2.5 sticky left-0 bg-white">
                      <div className="text-xs font-mono text-p900">{p.code}</div>
                      {p.description && <div className="text-[10px] text-g400">{p.description}</div>}
                    </td>
                    {roles.map(r => {
                      const key = `${r.id}::${p.id}`
                      const has = rolePerms.has(key)
                      return (
                        <td key={r.id} className="px-3 py-2.5 text-center">
                          <button onClick={() => toggle(r.id, p.id)} className={`w-5 h-5 rounded-md transition cursor-pointer ${has ? 'bg-p600' : 'border-[1.5px] border-g200 bg-white hover:border-p400'}`}>
                            {has && <span className="text-white text-[10px]">✓</span>}
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function AdminPage() {
  const { pathname } = useLocation()
  let view = 'users'
  if (pathname.includes('/admin/company')) view = 'company'
  else if (pathname.includes('/admin/audit')) view = 'audit'
  else if (pathname.includes('/admin/settings')) view = 'settings'
  else if (pathname.includes('/admin/permissions')) view = 'permissions'

  return (
    <>
      <Sidebar label="Admin" items={ADMIN_SIDEBAR} />
      <main className="flex-1 p-10 overflow-auto">
        {view === 'users' && <UsersView />}
        {view === 'company' && <CompanyView />}
        {view === 'audit' && <AuditView />}
        {view === 'settings' && <SettingsView />}
        {view === 'permissions' && <PermissionsView />}
      </main>
    </>
  )
}
