import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AddContactModal from '../components/crm/AddContactModal'

const STAGE_COLORS = {
  'New Lead': '#6B7280',
  'Attempting Contact': '#2563EB',
  'Contacted': '#7C3AED',
  'Qualified': '#0891B2',
  'Presentation': '#D97706',
  'Decision Pending': '#EA580C',
  'Closed Won': '#16A34A',
  'Closed Lost': '#DC2626',
}

const STAGES = Object.keys(STAGE_COLORS)

const DEMO_CONTACTS = [
  {
    id: 'demo-1',
    created_at: '2026-03-10T09:00:00Z',
    first_name: 'Sarah',
    last_name: 'Khalil',
    company: 'BCG',
    role: 'Managing Director',
    email: 'sarah.khalil@bcg.com',
    phone: '+962 79 555 0101',
    assigned_to: 'Karim Al Rifai',
    stage: 'Qualified',
    status: 'Active',
    last_call: '2026-04-14T10:30:00Z',
    last_note: 'Discussed partnership scope and timeline.',
    note_date: '2026-04-14T10:30:00Z',
  },
  {
    id: 'demo-2',
    created_at: '2026-02-22T11:00:00Z',
    first_name: 'Tariq',
    last_name: 'Mansour',
    company: 'ZLEND',
    role: 'CTO',
    email: 'tariq@zlend.io',
    phone: '+962 78 444 0202',
    assigned_to: 'Lina Ayyoub',
    stage: 'Presentation',
    status: 'Active',
    last_call: '2026-04-12T14:00:00Z',
    last_note: 'Demo scheduled for next week.',
    note_date: '2026-04-12T14:00:00Z',
  },
  {
    id: 'demo-3',
    created_at: '2026-01-15T08:00:00Z',
    first_name: 'Lina',
    last_name: 'Ayyoub',
    company: 'Aramex',
    role: 'VP Operations',
    email: 'lina.a@aramex.com',
    phone: '+962 79 333 0303',
    assigned_to: 'Sarah Khalil',
    stage: 'New Lead',
    status: 'Active',
    last_call: null,
    last_note: 'Initial outreach via LinkedIn.',
    note_date: '2026-04-10T16:00:00Z',
  },
  {
    id: 'demo-4',
    created_at: '2026-03-28T13:00:00Z',
    first_name: 'Karim',
    last_name: 'Al Rifai',
    company: 'Arab Bank',
    role: 'Head of Digital',
    email: 'k.alrifai@arabbank.com',
    phone: '+962 77 222 0404',
    assigned_to: 'Tariq Mansour',
    stage: 'Closed Won',
    status: 'Closed',
    last_call: '2026-04-08T09:15:00Z',
    last_note: 'Contract signed. Onboarding starts May 1.',
    note_date: '2026-04-08T09:15:00Z',
  },
]

function StageBadge({ stage }) {
  const color = STAGE_COLORS[stage] || '#6B7280'
  return (
    <span
      className="inline-block text-xs font-medium px-2.5 py-0.5 rounded-full whitespace-nowrap"
      style={{ backgroundColor: color + '18', color }}
    >
      {stage}
    </span>
  )
}

function StatusBadge({ status }) {
  const isActive = status?.toLowerCase() === 'active'
  return (
    <span className={`inline-block text-xs font-medium px-2.5 py-0.5 rounded-full whitespace-nowrap ${
      isActive ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500'
    }`}>
      {status || 'Active'}
    </span>
  )
}

function formatDate(d) {
  if (!d) return '--'
  const date = new Date(d)
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function truncate(str, len = 30) {
  if (!str) return '--'
  return str.length > len ? str.slice(0, len) + '...' : str
}

export default function CRMPage() {
  const navigate = useNavigate()
  const [contacts, setContacts] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [stageFilter, setStageFilter] = useState('All')
  const [showAddModal, setShowAddModal] = useState(false)
  const [isDemo, setIsDemo] = useState(false)

  useEffect(() => {
    loadContacts()
  }, [])

  async function loadContacts() {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('crm_contacts')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      if (data && data.length > 0) {
        setContacts(data)
        setIsDemo(false)
      } else {
        setContacts(DEMO_CONTACTS)
        setIsDemo(true)
      }
    } catch {
      setContacts(DEMO_CONTACTS)
      setIsDemo(true)
    }
    setLoading(false)
  }

  const filtered = contacts.filter(c => {
    const name = `${c.first_name} ${c.last_name}`.toLowerCase()
    const matchSearch = !search ||
      name.includes(search.toLowerCase()) ||
      (c.company || '').toLowerCase().includes(search.toLowerCase()) ||
      (c.email || '').toLowerCase().includes(search.toLowerCase())
    const matchStage = stageFilter === 'All' || c.stage === stageFilter
    return matchSearch && matchStage
  })

  function handleExport() {
    const headers = ['Name', 'Company', 'Email', 'Phone', 'Stage', 'Status', 'Assigned']
    const rows = filtered.map(c => [
      `${c.first_name} ${c.last_name}`,
      c.company || '',
      c.email || '',
      c.phone || '',
      c.stage || '',
      c.status || '',
      c.assigned_to || '',
    ])
    const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'crm_contacts.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  function handleRowClick(contact) {
    navigate(`/crm/${contact.id}`, { state: { contact, isDemo } })
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Purple toolbar */}
      <div className="bg-gradient-to-r from-p600 to-p800 px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold text-white tracking-tight">CRM</h1>
          {isDemo && (
            <span className="text-xs bg-white/20 text-white/90 px-2.5 py-0.5 rounded-full font-medium">
              Demo Data
            </span>
          )}
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 bg-white text-p700 rounded-xl text-sm font-medium hover:bg-p50 transition cursor-pointer flex items-center gap-1.5"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1v12M1 7h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
            Add Contact
          </button>
          <button className="px-4 py-2 bg-white/15 text-white rounded-xl text-sm font-medium hover:bg-white/25 transition cursor-pointer flex items-center gap-1.5">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1.5v3M7 9.5v3M1.5 7h3M9.5 7h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/><circle cx="7" cy="7" r="2" stroke="currentColor" strokeWidth="1.5"/></svg>
            Settings
          </button>
        </div>
      </div>

      {/* Search / Filter bar */}
      <div className="px-8 py-4 bg-white border-b border-g100 flex items-center gap-3 flex-wrap">
        <input
          className="px-4 py-2 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none w-[280px] focus:border-p500 focus:ring-3 focus:ring-p600/10 placeholder:text-g400"
          placeholder="Search contacts..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select
          value={stageFilter}
          onChange={e => setStageFilter(e.target.value)}
          className="px-3.5 py-2 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none focus:border-p500 cursor-pointer"
        >
          <option value="All">All Stages</option>
          {STAGES.map(s => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <div className="flex-1" />
        <button
          onClick={handleExport}
          className="px-4 py-2 border-[1.5px] border-g200 rounded-xl text-sm font-medium text-g600 bg-white hover:border-p300 hover:text-p600 transition cursor-pointer flex items-center gap-1.5"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1v8M3.5 5.5L7 9l3.5-3.5M2 12h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          Export
        </button>
        <span className="text-xs text-g400 font-medium">
          {filtered.length} contact{filtered.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto px-8 py-5">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-sm text-g400">Loading contacts...</div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border-[1.5px] border-g100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-g100 bg-g50/50">
                    <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Created</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Assigned</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Name</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Phone</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Email</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Stage</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Status</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Last Call</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Last Note</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Note Date</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(contact => (
                    <tr
                      key={contact.id}
                      onClick={() => handleRowClick(contact)}
                      className="border-b border-g100 last:border-b-0 hover:bg-p50/50 cursor-pointer transition"
                    >
                      <td className="px-4 py-3 text-g600 whitespace-nowrap">{formatDate(contact.created_at)}</td>
                      <td className="px-4 py-3 text-p900 whitespace-nowrap">{contact.assigned_to || '--'}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-p600 text-white flex items-center justify-center text-xs font-semibold shrink-0">
                            {(contact.first_name?.[0] || '') + (contact.last_name?.[0] || '')}
                          </div>
                          <div>
                            <div className="font-medium text-p900">{contact.first_name} {contact.last_name}</div>
                            <div className="text-xs text-g400">{contact.company || ''}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-g600 whitespace-nowrap">{contact.phone || '--'}</td>
                      <td className="px-4 py-3 text-g600 whitespace-nowrap">{contact.email || '--'}</td>
                      <td className="px-4 py-3"><StageBadge stage={contact.stage} /></td>
                      <td className="px-4 py-3"><StatusBadge status={contact.status} /></td>
                      <td className="px-4 py-3 text-g600 whitespace-nowrap">{formatDate(contact.last_call)}</td>
                      <td className="px-4 py-3 text-g600 max-w-[180px]">{truncate(contact.last_note)}</td>
                      <td className="px-4 py-3 text-g600 whitespace-nowrap">{formatDate(contact.note_date)}</td>
                      <td className="px-4 py-3">
                        <button
                          onClick={e => { e.stopPropagation(); handleRowClick(contact) }}
                          className="text-xs text-p600 font-medium hover:text-p800 transition cursor-pointer"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan="11" className="text-center py-12 text-g400">
                        No contacts match your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Add Contact Modal */}
      {showAddModal && (
        <AddContactModal
          onClose={() => setShowAddModal(false)}
          onSaved={() => {
            setShowAddModal(false)
            loadContacts()
          }}
        />
      )}
    </div>
  )
}
