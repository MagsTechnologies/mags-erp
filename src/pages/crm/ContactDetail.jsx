import { useState, useEffect } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import AddNoteModal from '../../components/crm/AddNoteModal'
import AddContactModal from '../../components/crm/AddContactModal'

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


function StageBadge({ stage }) {
  const color = STAGE_COLORS[stage] || '#6B7280'
  return (
    <span
      className="inline-block text-xs font-medium px-2.5 py-0.5 rounded-full"
      style={{ backgroundColor: color + '18', color }}
    >
      {stage}
    </span>
  )
}

function StatusBadge({ status }) {
  const isActive = status?.toLowerCase() === 'active'
  return (
    <span className={`inline-block text-xs font-medium px-2.5 py-0.5 rounded-full ${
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

function formatDateTime(d) {
  if (!d) return '--'
  const date = new Date(d)
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) +
    ' at ' + date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

function ActivityIcon({ type }) {
  const icons = {
    call: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M14.5 11.2v1.8a1.2 1.2 0 01-1.3 1.2 11.9 11.9 0 01-5.2-1.8A11.7 11.7 0 014.4 8.8 11.9 11.9 0 012.6 3.5 1.2 1.2 0 013.8 2.2h1.8a1.2 1.2 0 011.2 1 7.7 7.7 0 00.4 1.7 1.2 1.2 0 01-.3 1.3l-.8.8a9.6 9.6 0 003.6 3.6l.8-.8a1.2 1.2 0 011.3-.3 7.7 7.7 0 001.7.4 1.2 1.2 0 011 1.2z" stroke="#7C3AED" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/></svg>
    ),
    email: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1.5" y="3" width="13" height="10" rx="1.5" stroke="#2563EB" strokeWidth="1.3"/><path d="M1.5 4.5L8 9l6.5-4.5" stroke="#2563EB" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/></svg>
    ),
    meeting: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="5.5" r="2.5" stroke="#D97706" strokeWidth="1.3"/><path d="M3 13.5c0-2.5 2.2-4 5-4s5 1.5 5 4" stroke="#D97706" strokeWidth="1.3" strokeLinecap="round"/></svg>
    ),
    note: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M9.5 1.5h-5A1.5 1.5 0 003 3v10a1.5 1.5 0 001.5 1.5h7A1.5 1.5 0 0013 13V5L9.5 1.5z" stroke="#16A34A" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/><path d="M9.5 1.5V5H13" stroke="#16A34A" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/></svg>
    ),
  }
  return (
    <div className="w-8 h-8 rounded-full bg-g50 flex items-center justify-center shrink-0">
      {icons[type] || icons.note}
    </div>
  )
}

export default function ContactDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const passedContact = location.state?.contact

  const [contact, setContact] = useState(passedContact || null)
  const [notes, setNotes] = useState([])
  const [activities, setActivities] = useState([])
  const [loading, setLoading] = useState(!passedContact)
  const [activeTab, setActiveTab] = useState('overview')
  const [showNoteModal, setShowNoteModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showActivityModal, setShowActivityModal] = useState(false)
  const [activityForm, setActivityForm] = useState({ activity_type: 'call', subject: '', description: '' })

  useEffect(() => {
    if (!passedContact) loadContact()
    else loadRelatedData(passedContact.id)
  }, [id])

  async function loadContact() {
    setLoading(true)
    try {
      const { data, error } = await supabase.from('crm_contacts').select('*').eq('id', id).single()
      if (error) throw error
      if (data) {
        setContact(data)
        await loadRelatedData(data.id)
      }
    } catch {}
    setLoading(false)
  }

  async function loadRelatedData(contactId) {
    try {
      const [notesRes, activitiesRes] = await Promise.all([
        supabase.from('crm_notes').select('*').eq('contact_id', contactId).order('created_at', { ascending: false }),
        supabase.from('crm_activities').select('*').eq('contact_id', contactId).order('created_at', { ascending: false }),
      ])
      setNotes(notesRes.data || [])
      setActivities(activitiesRes.data || [])
    } catch {
      setNotes([]); setActivities([])
    }
  }

  async function submitActivity() {
    if (!activityForm.subject.trim()) return
    try {
      const { error } = await supabase.from('crm_activities').insert({
        contact_id: contact.id,
        activity_type: activityForm.activity_type,
        subject: activityForm.subject.trim(),
        description: activityForm.description.trim() || null,
      })
      if (error) throw error
      setShowActivityModal(false)
      setActivityForm({ activity_type: 'call', subject: '', description: '' })
      await loadRelatedData(contact.id)
    } catch (err) {
      console.error('Failed to log activity:', err)
      alert(err.message || 'Failed to log activity')
    }
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-sm text-g400">Loading contact...</div>
      </div>
    )
  }

  if (!contact) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <div className="text-sm text-g400 mb-4">Contact not found.</div>
          <button onClick={() => navigate('/crm')} className="text-sm text-p600 font-medium hover:text-p800 cursor-pointer">
            Back to CRM
          </button>
        </div>
      </div>
    )
  }

  const initials = (contact.first_name?.[0] || '') + (contact.last_name?.[0] || '')
  const fullName = `${contact.first_name} ${contact.last_name}`

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Top bar */}
      <div className="px-8 py-4 bg-white border-b border-g100 flex items-center gap-4">
        <button
          onClick={() => navigate('/crm')}
          className="flex items-center gap-1.5 text-sm text-g600 hover:text-p600 transition cursor-pointer"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M10 12L6 8l4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          Back to CRM
        </button>
      </div>

      {/* Header */}
      <div className="px-8 py-6 bg-white border-b border-g100">
        <div className="flex items-start gap-5">
          <div className="w-16 h-16 rounded-2xl bg-p600 text-white flex items-center justify-center text-xl font-bold shrink-0">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-2xl font-semibold text-p900 tracking-tight">{fullName}</h1>
              <StageBadge stage={contact.stage} />
              <StatusBadge status={contact.status} />
            </div>
            <p className="text-sm text-g600">
              {contact.role && <span>{contact.role}</span>}
              {contact.role && contact.company && <span> at </span>}
              {contact.company && <span className="font-medium text-p900">{contact.company}</span>}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setShowEditModal(true)}
              className="px-4 py-2 border-[1.5px] border-g200 rounded-xl text-sm font-medium text-g600 bg-white hover:border-p300 hover:text-p600 transition cursor-pointer"
            >
              Edit Contact
            </button>
            <button
              onClick={() => setShowNoteModal(true)}
              className="px-4 py-2 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer"
            >
              Add Note
            </button>
            <button
              onClick={() => setShowActivityModal(true)}
              className="px-4 py-2 border-[1.5px] border-p500 text-p600 rounded-xl text-sm font-medium hover:bg-p50 transition cursor-pointer"
            >
              Log Activity
            </button>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left info panel */}
        <div className="w-[260px] bg-white border-r border-g100 p-6 overflow-y-auto shrink-0">
          <div className="space-y-5">
            <InfoItem label="Email" value={contact.email} />
            <InfoItem label="Phone" value={contact.phone} />
            <InfoItem label="Company" value={contact.company} />
            <InfoItem label="Role" value={contact.role} />
            <InfoItem label="Assigned To" value={contact.assigned_to} />
            <div>
              <div className="text-xs font-semibold text-g400 uppercase tracking-wider mb-1.5">Stage</div>
              <StageBadge stage={contact.stage} />
            </div>
            <div>
              <div className="text-xs font-semibold text-g400 uppercase tracking-wider mb-1.5">Status</div>
              <StatusBadge status={contact.status} />
            </div>
            <InfoItem label="Created" value={formatDate(contact.created_at)} />
          </div>
        </div>

        {/* Right content area */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Tabs */}
          <div className="flex gap-1 mb-6 border-b border-g100 pb-0">
            {['overview', 'activities'].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2.5 text-sm font-medium capitalize transition cursor-pointer border-b-2 -mb-px ${
                  activeTab === tab
                    ? 'text-p600 border-p600'
                    : 'text-g400 border-transparent hover:text-p900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {activeTab === 'overview' && (
            <div>
              {/* Stat cards */}
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-5">
                  <div className="text-xs text-g400 font-medium uppercase tracking-wider mb-2">Notes</div>
                  <div className="text-3xl font-bold text-p900 tracking-tight">{notes.length}</div>
                  <div className="text-xs text-p500 mt-1 font-medium">Total notes</div>
                </div>
                <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-5">
                  <div className="text-xs text-g400 font-medium uppercase tracking-wider mb-2">Activities</div>
                  <div className="text-3xl font-bold text-p900 tracking-tight">{activities.length}</div>
                  <div className="text-xs text-p500 mt-1 font-medium">Logged activities</div>
                </div>
              </div>

              {/* Notes list */}
              <h3 className="text-sm font-semibold text-p900 mb-3">Recent Notes</h3>
              <div className="space-y-3">
                {notes.length === 0 ? (
                  <div className="text-sm text-g400 py-6 text-center bg-white rounded-xl border-[1.5px] border-g100">
                    No notes yet. Click "Add Note" to create one.
                  </div>
                ) : notes.map(note => (
                  <div key={note.id} className="bg-white border-[1.5px] border-g100 rounded-xl p-4 hover:border-p300 transition">
                    <p className="text-sm text-p900 leading-relaxed">{note.body || note.text}</p>
                    <p className="text-xs text-g400 mt-2">{formatDateTime(note.created_at)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'activities' && (
            <div>
              <div className="space-y-3">
                {activities.length === 0 ? (
                  <div className="text-sm text-g400 py-6 text-center bg-white rounded-xl border-[1.5px] border-g100">
                    No activities logged yet. Click "Log Activity" to add one.
                  </div>
                ) : activities.map(activity => (
                  <div key={activity.id} className="bg-white border-[1.5px] border-g100 rounded-xl p-4 hover:border-p300 transition flex items-start gap-3">
                    <ActivityIcon type={activity.activity_type || activity.type} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-xs font-semibold text-p700 uppercase">{activity.activity_type || activity.type}</span>
                        <span className="text-xs text-g400">{formatDateTime(activity.created_at)}</span>
                      </div>
                      <p className="text-sm text-p900 font-medium">{activity.subject || activity.description}</p>
                      {activity.subject && activity.description && <p className="text-xs text-g600 mt-1">{activity.description}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {showNoteModal && (
        <AddNoteModal
          contactId={contact.id}
          onClose={() => setShowNoteModal(false)}
          onSaved={(newNote) => {
            setShowNoteModal(false)
            if (newNote) setNotes(prev => [newNote, ...prev])
            else loadRelatedData(contact.id)
          }}
        />
      )}

      {showEditModal && (
        <AddContactModal
          contact={contact}
          onClose={() => setShowEditModal(false)}
          onSaved={(updated) => {
            setShowEditModal(false)
            if (updated) setContact(updated)
          }}
        />
      )}

      {showActivityModal && (
        <div className="fixed inset-0 bg-p900/40 z-50 flex items-center justify-center p-4" onClick={() => setShowActivityModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-p900 mb-4">Log Activity</h2>
            <div className="flex flex-col gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-g400 uppercase tracking-wider mb-1.5">Type</label>
                <select value={activityForm.activity_type} onChange={e => setActivityForm(f => ({ ...f, activity_type: e.target.value }))} className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 text-p900 bg-white">
                  {['call', 'email', 'meeting', 'note', 'task', 'follow_up'].map(t => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-g400 uppercase tracking-wider mb-1.5">Subject</label>
                <input value={activityForm.subject} onChange={e => setActivityForm(f => ({ ...f, subject: e.target.value }))} className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 text-p900" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-g400 uppercase tracking-wider mb-1.5">Description</label>
                <textarea value={activityForm.description} onChange={e => setActivityForm(f => ({ ...f, description: e.target.value }))} rows={3} className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 text-p900 resize-none" />
              </div>
            </div>
            <div className="flex gap-2.5 justify-end mt-5">
              <button onClick={() => setShowActivityModal(false)} className="px-5 py-2.5 border-[1.5px] border-g200 bg-white rounded-lg text-sm text-g600 cursor-pointer hover:border-p300">Cancel</button>
              <button onClick={submitActivity} disabled={!activityForm.subject.trim()} className="px-5 py-2.5 bg-p600 text-white rounded-lg text-sm font-medium cursor-pointer hover:bg-p700 disabled:opacity-50">Log</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function InfoItem({ label, value }) {
  return (
    <div>
      <div className="text-xs font-semibold text-g400 uppercase tracking-wider mb-1">{label}</div>
      <div className="text-sm text-p900">{value || '--'}</div>
    </div>
  )
}
