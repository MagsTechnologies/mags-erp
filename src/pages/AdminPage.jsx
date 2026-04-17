import { useState, useEffect } from 'react'
import Sidebar from '../components/layout/Sidebar'
import { supabase } from '../lib/supabase'

const ADMIN_SIDEBAR = [
  { text: 'Users & Roles', to: '/admin', end: true, icon: '\uD83D\uDC65' },
  { text: 'Company', to: '/admin/company', icon: '\uD83C\uDFE2' },
  { text: 'Permissions', to: '/admin/permissions', icon: '\uD83D\uDD12' },
  { divider: true },
  { label: 'System' },
  { text: 'Settings', to: '/admin/settings', icon: '\u2699' },
  { text: 'Audit Log', to: '/admin/audit', icon: '\uD83D\uDCDD' },
]

const DEMO_USERS = [
  { id: 'u1', name: 'Rami Salihieh', email: 'rami@mags-group.com', role: 'Chief Executive Officer', access: 'Admin', status: 'active', initials: 'RS' },
  { id: 'u2', name: 'Hasan Darwish', email: 'hasan@mags-group.com', role: 'Chief Technology Officer', access: 'Admin', status: 'active', initials: 'HD' },
  { id: 'u3', name: 'Hamzeh Al Yousef', email: 'hamzeh@mags-group.com', role: 'Chief Operating Officer', access: 'Manager', status: 'active', initials: 'HY' },
  { id: 'u4', name: 'Hussein Al Smadi', email: 'hussein@mags-group.com', role: 'Chief Legal Counsel', access: 'Manager', status: 'active', initials: 'HS' },
  { id: 'u5', name: 'Mutaz Al Yousef', email: 'mutaz@mags-group.com', role: 'Chief Financial Officer', access: 'Manager', status: 'active', initials: 'MY' },
  { id: 'u6', name: 'Zina', email: 'zina@mags-group.com', role: 'Technical Team Lead', access: 'Manager', status: 'active', initials: 'ZI' },
  { id: 'u7', name: 'Merna', email: 'merna@mags-group.com', role: 'IT Operations Lead', access: 'Manager', status: 'active', initials: 'ME' },
  { id: 'u8', name: 'Omar', email: 'omar@mags-group.com', role: 'Junior Developer', access: 'Staff', status: 'active', initials: 'OM' },
  { id: 'u9', name: 'Tala', email: 'tala@mags-group.com', role: 'Designer', access: 'Staff', status: 'active', initials: 'TA' },
  { id: 'u10', name: 'Nour', email: 'nour@mags-group.com', role: 'Senior Associate', access: 'Staff', status: 'active', initials: 'NO' },
  { id: 'u11', name: 'Syd', email: 'syd@mags-group.com', role: 'Senior Associate', access: 'Staff', status: 'active', initials: 'SY' },
  { id: 'u12', name: 'Eqab', email: 'eqab@mags-group.com', role: 'Senior Associate', access: 'Staff', status: 'active', initials: 'EQ' },
  { id: 'u13', name: 'Chris', email: 'chris@mags-group.com', role: 'Associate', access: 'Staff', status: 'active', initials: 'CH' },
  { id: 'u14', name: 'Jenny', email: 'jenny@mags-group.com', role: 'Associate', access: 'Staff', status: 'active', initials: 'JE' },
  { id: 'u15', name: 'Charlie', email: 'charlie@mags-group.com', role: 'Associate', access: 'Staff', status: 'active', initials: 'CL' },
]

const accessColors = {
  Admin: 'bg-p100 text-p700',
  Manager: 'bg-blue-50 text-blue-700',
  Staff: 'bg-green-50 text-green-700',
  Viewer: 'bg-gray-100 text-gray-600',
}

function UsersView() {
  const [users, setUsers] = useState(DEMO_USERS)
  const [showModal, setShowModal] = useState(false)

  useEffect(() => {
    supabase.from('employees').select('*').order('name').then(({ data }) => {
      if (data?.length) setUsers(data.map(e => ({
        ...e, access: e.employment_type === 'full_time' ? 'Staff' : 'Viewer',
        initials: e.name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase(),
        email: e.email || `${e.name.split(' ')[0].toLowerCase()}@mags-group.com`,
      })))
    })
  }, [])

  return (
    <div>
      <div className="flex justify-between items-start mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight">Users & Roles</h1>
          <p className="text-sm text-g600 mt-1">Manage staff accounts and access levels</p>
        </div>
        <button onClick={() => setShowModal(true)} className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer">
          + Add User
        </button>
      </div>
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-g100">
              {['Name', 'Email', 'Role', 'Access', 'Status', ''].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-g400 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} className="border-b border-g100 hover:bg-p50 transition">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-p600 text-white flex items-center justify-center text-xs font-semibold shrink-0">{u.initials}</div>
                    <span className="text-sm font-medium text-p900">{u.name}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-p600">{u.email}</td>
                <td className="px-4 py-3 text-sm text-g600">{u.role}</td>
                <td className="px-4 py-3"><span className={`text-xs font-medium px-2 py-0.5 rounded-full ${accessColors[u.access] || accessColors.Staff}`}>{u.access}</span></td>
                <td className="px-4 py-3"><span className="text-xs font-medium px-2 py-0.5 rounded-full bg-green-50 text-green-600">Active</span></td>
                <td className="px-4 py-3 text-right">
                  <button className="text-g400 hover:text-p600 text-sm cursor-pointer">Edit</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function CompanyView() {
  return (
    <div>
      <h1 className="text-2xl font-semibold text-p900 tracking-tight mb-8">Company</h1>
      <div className="grid grid-cols-2 gap-6">
        <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6">
          <h3 className="text-base font-semibold text-p900 mb-4">Company Info</h3>
          {[['Company Name', 'MAGS Group'], ['Industry', 'Technology & Consulting'], ['Country', 'Jordan'], ['Website', 'www.mags-group.com']].map(([l, v]) => (
            <div key={l} className="mb-3.5">
              <label className="block text-xs font-semibold text-g400 uppercase tracking-wider mb-1.5">{l}</label>
              <input defaultValue={v} className="w-full px-3.5 py-2.5 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400" />
            </div>
          ))}
          <button className="mt-2 px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer">Save Changes</button>
        </div>
        <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6">
          <h3 className="text-base font-semibold text-p900 mb-4">Working Hours</h3>
          {[['Work Days', 'Sunday - Thursday'], ['Start Time', '09:00'], ['End Time', '18:00'], ['Annual Leave (days)', '14']].map(([l, v]) => (
            <div key={l} className="mb-3.5">
              <label className="block text-xs font-semibold text-g400 uppercase tracking-wider mb-1.5">{l}</label>
              <input defaultValue={v} className="w-full px-3.5 py-2.5 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400" />
            </div>
          ))}
          <button className="mt-2 px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer">Save Changes</button>
        </div>
      </div>
    </div>
  )
}

function AuditView() {
  const logs = [
    { time: 'Apr 16, 2026 · 10:30 AM', user: 'Haze A.', action: 'Added contact: Sarah Khalil', section: 'CRM', color: 'bg-p100 text-p700' },
    { time: 'Apr 16, 2026 · 09:45 AM', user: 'Rami S.', action: 'Updated project: ZLEND', section: 'Projects', color: 'bg-blue-50 text-blue-700' },
    { time: 'Apr 15, 2026 · 06:05 PM', user: 'Haze A.', action: 'Clocked out', section: 'HR', color: 'bg-green-50 text-green-700' },
    { time: 'Apr 15, 2026 · 09:02 AM', user: 'Haze A.', action: 'Clocked in', section: 'HR', color: 'bg-green-50 text-green-700' },
    { time: 'Apr 14, 2026 · 02:15 PM', user: 'Rami S.', action: 'Added note to: Tariq Mansour', section: 'CRM', color: 'bg-p100 text-p700' },
  ]
  return (
    <div>
      <h1 className="text-2xl font-semibold text-p900 tracking-tight mb-8">Audit Log</h1>
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        <table className="w-full border-collapse">
          <thead><tr className="border-b border-g100">
            {['Time', 'User', 'Action', 'Section'].map(h => <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-g400 uppercase tracking-wider">{h}</th>)}
          </tr></thead>
          <tbody>
            {logs.map((l, i) => (
              <tr key={i} className="border-b border-g100 last:border-0">
                <td className="px-4 py-3 text-sm text-g400">{l.time}</td>
                <td className="px-4 py-3 text-sm font-medium">{l.user}</td>
                <td className="px-4 py-3 text-sm">{l.action}</td>
                <td className="px-4 py-3"><span className={`text-xs font-medium px-2 py-0.5 rounded-full ${l.color}`}>{l.section}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function SettingsView() {
  const settings = [
    { label: 'Allow self clock-in', sub: 'Staff can clock in without manager approval', on: true },
    { label: 'Require leave approval', sub: 'Leave requests need manager sign-off', on: true },
    { label: 'CRM access for all staff', sub: 'All employees can view CRM contacts', on: false },
  ]
  return (
    <div>
      <h1 className="text-2xl font-semibold text-p900 tracking-tight mb-8">Settings</h1>
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6">
        <h3 className="text-base font-semibold text-p900 mb-4">Portal Settings</h3>
        {settings.map((s, i) => (
          <div key={i} className="flex justify-between items-center py-3 border-b border-g100 last:border-0">
            <div>
              <div className="text-sm font-medium text-p900">{s.label}</div>
              <div className="text-xs text-g400 mt-0.5">{s.sub}</div>
            </div>
            <label className="relative inline-block w-11 h-6 cursor-pointer">
              <input type="checkbox" defaultChecked={s.on} className="sr-only peer" />
              <div className="w-11 h-6 bg-g200 rounded-full peer-checked:bg-p600 transition" />
              <div className="absolute top-[3px] left-[3px] w-[18px] h-[18px] bg-white rounded-full peer-checked:translate-x-5 transition" />
            </label>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function AdminPage() {
  const [view, setView] = useState('users')
  const path = window.location.pathname

  useEffect(() => {
    if (path.includes('company')) setView('company')
    else if (path.includes('audit')) setView('audit')
    else if (path.includes('settings')) setView('settings')
    else if (path.includes('permissions')) setView('permissions')
    else setView('users')
  }, [path])

  return (
    <>
      <Sidebar label="Admin" items={ADMIN_SIDEBAR} />
      <main className="flex-1 p-10 overflow-auto">
        {view === 'users' && <UsersView />}
        {view === 'company' && <CompanyView />}
        {view === 'audit' && <AuditView />}
        {view === 'settings' && <SettingsView />}
        {view === 'permissions' && <div className="text-center py-20 text-g400">Permissions matrix coming soon</div>}
      </main>
    </>
  )
}
