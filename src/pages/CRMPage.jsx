import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AddContactModal from '../components/crm/AddContactModal'
import { Plus, Download, Search, FolderOpen, Pencil, Phone, Users } from 'lucide-react'

const STAGE_COLORS = {
  'new-lead': { label: 'New Lead', color: '#6B7280', bg: '#F3F4F6' },
  'attempting-contact': { label: 'Attempting Contact', color: '#2563EB', bg: '#EFF6FF' },
  'contacted': { label: 'Contacted', color: '#7C3AED', bg: '#F5F3FF' },
  'qualified': { label: 'Qualified', color: '#0891B2', bg: '#ECFEFF' },
  'presentation': { label: 'Presentation / Offer', color: '#D97706', bg: '#FFFBEB' },
  'decision-pending': { label: 'Decision Pending', color: '#EA580C', bg: '#FFF7ED' },
  'closed-won': { label: 'Closed – Won', color: '#16A34A', bg: '#F0FDF4' },
  'closed-lost': { label: 'Closed – Lost', color: '#DC2626', bg: '#FEF2F2' },
  'onboarding': { label: 'Onboarding', color: '#0D9488', bg: '#F0FDFA' },
  'active-client': { label: 'Active Client', color: '#B45309', bg: '#FFFBEB' },
  'retention': { label: 'Retention / Expansion', color: '#059669', bg: '#ECFDF5' },
  'churned': { label: 'Churned', color: '#9B97B0', bg: '#EDEBF5' },
}

const STAGE_KEYS = Object.keys(STAGE_COLORS)


function StageBadge({ stage }) {
  const s = STAGE_COLORS[stage] || { label: stage, color: '#6B7280', bg: '#F3F4F6' }
  return <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: s.bg, color: s.color }}>{s.label}</span>
}

function StatusDot({ stage }) {
  const s = STAGE_COLORS[stage]
  return <span className="inline-block w-2 h-2 rounded-full" style={{ background: s?.color || '#9B97B0' }} />
}

export default function CRMPage() {
  const navigate = useNavigate()
  const [contacts, setContacts] = useState([])
  const [loading, setLoading] = useState(true)
  const [assignees, setAssignees] = useState({})
  const [search, setSearch] = useState('')
  const [stageFilter, setStageFilter] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)
  const [recentlyViewed, setRecentlyViewed] = useState([])

  useEffect(() => { loadContacts(); loadAssignees() }, [])

  async function loadContacts() {
    setLoading(true)
    try {
      const { data, error } = await supabase.from('crm_contacts').select('*').order('created_at', { ascending: false })
      if (error) throw error
      setContacts(data || [])
    } catch {
      setContacts([])
    } finally {
      setLoading(false)
    }
  }

  async function loadAssignees() {
    try {
      const { data } = await supabase.from('employees').select('id, first_name, last_name').eq('status', 'active')
      if (data) {
        const map = {}
        data.forEach(e => {
          const initials = ((e.first_name?.[0] || '') + (e.last_name?.[0] || '')).toUpperCase()
          map[e.id] = `${e.first_name || ''} ${e.last_name || ''}`.trim()
          if (initials) map[initials] = map[e.id]
        })
        setAssignees(map)
      }
    } catch {}
  }

  const filtered = contacts.filter(c => {
    const name = `${c.first_name} ${c.last_name}`.toLowerCase()
    if (search && !name.includes(search.toLowerCase()) && !(c.company || '').toLowerCase().includes(search.toLowerCase()) && !(c.role || '').toLowerCase().includes(search.toLowerCase())) return false
    if (stageFilter && c.stage !== stageFilter) return false
    return true
  })

  function handleRowClick(contact) {
    const fullName = `${contact.first_name} ${contact.last_name}`
    setRecentlyViewed(prev => {
      const filtered = prev.filter(n => n !== fullName)
      return [fullName, ...filtered].slice(0, 5)
    })
    navigate(`/crm/${contact.id}`, { state: { contact } })
  }

  function handleContactAdded(newContact) {
    if (newContact) setContacts(prev => [newContact, ...prev])
    setShowAddModal(false)
  }

  function handleExport() {
    const headers = ['Created', 'Assigned', 'Name', 'Phone', 'Email', 'Stage', 'Status', 'Last Call', 'Last Note', 'Note Date']
    const rows = filtered.map(c => [c.created_at, assignees[c.assigned_to] || c.assigned_to, `${c.first_name} ${c.last_name}`, c.phone, c.email, c.stage, c.status, c.last_call, c.last_note, c.note_date])
    const csv = [headers, ...rows].map(r => r.map(v => `"${v || ''}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'crm_contacts.csv'; a.click()
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden h-[calc(100vh-64px)]">

      {/* Purple toolbar - matching original HTML */}
      <div className="bg-p600 px-5 py-2.5 flex items-center gap-2 shrink-0">
        <button onClick={() => setShowAddModal(true)} className="bg-white/15 text-white border-none rounded-lg px-3.5 py-[7px] text-sm font-medium cursor-pointer hover:bg-white/25 transition flex items-center gap-1.5">
          <Plus size={14} /> Add a Contact
        </button>
      </div>

      {/* List view */}
      <div className="flex-1 flex flex-col overflow-hidden p-5 gap-3">

        {/* Search row */}
        <div className="flex gap-3 items-center">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-g400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search contacts..."
              className="w-full pl-9 pr-4 py-[9px] border-[1.5px] border-g200 rounded-lg text-sm bg-white text-p900 outline-none focus:border-p400 placeholder:text-g400" />
          </div>
          <select value={stageFilter} onChange={e => setStageFilter(e.target.value)}
            className="px-3.5 py-[9px] border-[1.5px] border-g200 rounded-lg text-sm bg-white text-p900 outline-none focus:border-p400 cursor-pointer">
            <option value="">All Stages</option>
            {STAGE_KEYS.map(k => <option key={k} value={k}>{STAGE_COLORS[k].label}</option>)}
          </select>
          <button onClick={handleExport} className="px-4 py-[9px] border-[1.5px] border-g200 rounded-lg text-sm font-medium text-g600 bg-white hover:border-p300 hover:text-p600 transition cursor-pointer flex items-center gap-1.5">
            <Download size={14} /> Export
          </button>
        </div>

        {/* Meta row */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-g600">{filtered.length} contact{filtered.length !== 1 ? 's' : ''}</span>
          <div className="flex items-center gap-2 text-xs text-g400">
            Recently viewed:
            {recentlyViewed.length === 0 ? <span>None</span> : recentlyViewed.map((name, i) => (
              <span key={i} className="text-p600 cursor-pointer hover:underline" onClick={() => {
                const ct = contacts.find(c => `${c.first_name} ${c.last_name}` === name)
                if (ct) handleRowClick(ct)
              }}>{name}</span>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto bg-white rounded-xl border-[1.5px] border-g100">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-g100 bg-white sticky top-0">
                {['Created', 'Assigned', 'Name', 'Phone', 'Email', 'Stage', 'Status', 'Last Call', 'Last Note', 'Note Date', ''].map(h => (
                  <th key={h} className="px-3.5 py-2.5 text-left text-[11px] font-semibold text-g400 uppercase tracking-wider whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(ct => (
                <tr key={ct.id} onClick={() => handleRowClick(ct)} className="border-b border-g100 last:border-0 hover:bg-p50 cursor-pointer transition">
                  <td className="px-3.5 py-2.5 text-g400 text-xs whitespace-nowrap">
                    {ct.created_at}<br /><span className="text-[11px]">{ct.created_time || ''}</span>
                  </td>
                  <td className="px-3.5 py-2.5 text-sm whitespace-nowrap">{ASSIGNEES[ct.assigned_to] || ct.assigned_to}</td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap font-medium text-sm">{ct.first_name} {ct.last_name}</td>
                  <td className="px-3.5 py-2.5 text-g600 text-xs whitespace-nowrap">{ct.phone}</td>
                  <td className="px-3.5 py-2.5 text-p600 text-xs whitespace-nowrap">{ct.email}</td>
                  <td className="px-3.5 py-2.5"><StageBadge stage={ct.stage} /></td>
                  <td className="px-3.5 py-2.5"><StatusDot stage={ct.stage} /></td>
                  <td className="px-3.5 py-2.5 text-g400 text-xs whitespace-nowrap">{ct.last_call || 'N/A'}</td>
                  <td className="px-3.5 py-2.5 text-g600 text-xs max-w-[180px] whitespace-normal leading-snug">{ct.last_note ? (ct.last_note.length > 40 ? ct.last_note.slice(0, 40) + '...' : ct.last_note) : '--'}</td>
                  <td className="px-3.5 py-2.5 text-g400 text-xs whitespace-nowrap">{ct.note_date || '--'}</td>
                  <td className="px-3.5 py-2.5">
                    <div className="flex gap-1.5">
                      <button onClick={e => { e.stopPropagation(); handleRowClick(ct) }} className="text-g400 hover:text-p600 cursor-pointer p-1 rounded hover:bg-p50 transition" title="Open">
                        <FolderOpen size={14} />
                      </button>
                      <button onClick={e => { e.stopPropagation(); handleRowClick(ct) }} className="text-g400 hover:text-p600 cursor-pointer p-1 rounded hover:bg-p50 transition" title="Note">
                        <Pencil size={14} />
                      </button>
                      <button onClick={e => { e.stopPropagation(); handleRowClick(ct) }} className="text-g400 hover:text-p600 cursor-pointer p-1 rounded hover:bg-p50 transition" title="Call">
                        <Phone size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && contacts.length === 0 && (
                <tr><td colSpan={11} className="text-center py-16">
                  <Users size={36} className="text-g200 mx-auto mb-2" />
                  <div className="text-sm font-medium text-p900 mb-1">No contacts yet</div>
                  <div className="text-xs text-g400 mb-3">Start building your pipeline by adding your first contact.</div>
                  <button onClick={() => setShowAddModal(true)} className="inline-flex items-center gap-1.5 px-4 py-2 bg-p600 text-white rounded-lg text-xs font-medium hover:bg-p700 cursor-pointer">
                    <Plus size={12} /> Add a Contact
                  </button>
                </td></tr>
              )}
              {!loading && filtered.length === 0 && contacts.length > 0 && (
                <tr><td colSpan={11} className="text-center py-12 text-g400">No contacts match your search.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Contact Modal */}
      {showAddModal && (
        <AddContactModal
          onClose={() => setShowAddModal(false)}
          onSaved={handleContactAdded}
        />
      )}
    </div>
  )
}
