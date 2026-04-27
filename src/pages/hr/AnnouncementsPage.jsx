import { useEffect, useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import { supabase } from '../../lib/supabase'
import { Megaphone, Plus, CheckCheck, Trash2, X, AlertCircle, AlertTriangle, Info } from 'lucide-react'

const PRIORITY_CONFIG = {
  urgent:  { label: 'Urgent',    bg: 'bg-red-50',    border: 'border-red-200',    dot: 'bg-red-600',    text: 'text-red-900',    badge: 'bg-red-600',    Icon: AlertCircle },
  high:    { label: 'Important', bg: 'bg-amber-50',  border: 'border-amber-200',  dot: 'bg-amber-600',  text: 'text-amber-900',  badge: 'bg-amber-600',  Icon: AlertTriangle },
  normal:  { label: 'Info',      bg: 'bg-green-50',  border: 'border-green-200',  dot: 'bg-green-600',  text: 'text-green-900',  badge: 'bg-green-600',  Icon: Info },
  low:     { label: 'FYI',       bg: 'bg-gray-50',   border: 'border-gray-200',   dot: 'bg-gray-500',   text: 'text-gray-900',   badge: 'bg-gray-500',   Icon: Info },
}

function fmtDate(d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState([])
  const [readIds, setReadIds] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [showModal, setShowModal] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null)
  const [newTitle, setNewTitle] = useState('')
  const [newBody, setNewBody] = useState('')
  const [newPriority, setNewPriority] = useState('urgent')
  const profile = useAuthStore(s => s.profile)

  useEffect(() => { loadAnnouncements() }, [])

  async function loadAnnouncements() {
    setLoading(true)
    try {
      const [annRes, readsRes] = await Promise.all([
        supabase.from('announcements')
          .select('*, employees!announcements_author_id_fkey(first_name, last_name)')
          .order('is_pinned', { ascending: false })
          .order('published_at', { ascending: false }),
        profile?.id
          ? supabase.from('announcement_reads').select('announcement_id').eq('employee_id', profile.id)
          : Promise.resolve({ data: [] }),
      ])
      if (annRes.error) throw annRes.error
      const reads = new Set((readsRes.data || []).map(r => r.announcement_id))
      const rows = (annRes.data || []).map(a => ({
        id: a.id,
        title: a.title,
        body: a.body,
        priority: a.priority || 'normal',
        author: a.employees ? `${a.employees.first_name} ${a.employees.last_name}` : 'System',
        initials: a.employees ? ((a.employees.first_name?.[0] || '') + (a.employees.last_name?.[0] || '')).toUpperCase() : 'SY',
        date: fmtDate(a.published_at || a.created_at),
        is_pinned: a.is_pinned,
        read: reads.has(a.id),
      }))
      setAnnouncements(rows)
      setReadIds(reads)
    } catch {
      setAnnouncements([])
    } finally {
      setLoading(false)
    }
  }

  const filtered = announcements.filter(a => filter === 'all' || a.priority === filter)
  const unread = announcements.filter(a => !a.read).length

  async function toggleRead(id) {
    const alreadyRead = readIds.has(id) || announcements.find(a => a.id === id)?.read
    setAnnouncements(prev => prev.map(a => a.id === id ? { ...a, read: !alreadyRead } : a))
    if (!profile?.id) return
    try {
      if (alreadyRead) {
        await supabase.from('announcement_reads').delete().eq('announcement_id', id).eq('employee_id', profile.id)
        setReadIds(prev => { const next = new Set(prev); next.delete(id); return next })
      } else {
        await supabase.from('announcement_reads').insert({ announcement_id: id, employee_id: profile.id })
        setReadIds(prev => new Set(prev).add(id))
      }
    } catch {}
  }

  async function markAllRead() {
    const toMark = announcements.filter(a => !a.read).map(a => a.id)
    setAnnouncements(prev => prev.map(a => ({ ...a, read: true })))
    if (!profile?.id || toMark.length === 0) return
    try {
      await supabase.from('announcement_reads').upsert(
        toMark.map(id => ({ announcement_id: id, employee_id: profile.id })),
        { onConflict: 'announcement_id,employee_id' }
      )
    } catch {}
  }

  async function postAnnouncement() {
    if (!newTitle.trim() || !newBody.trim()) return
    try {
      await supabase.from('announcements').insert({
        title: newTitle.trim(), body: newBody.trim(),
        priority: newPriority, author_id: profile?.id || null,
        is_pinned: false,
      })
      setNewTitle(''); setNewBody(''); setNewPriority('urgent'); setShowModal(false)
      loadAnnouncements()
    } catch (err) {
      console.error('postAnnouncement failed', err)
    }
  }

  async function deleteAnnouncement(id) {
    setAnnouncements(prev => prev.filter(a => a.id !== id))
    setShowDeleteConfirm(null)
    try { await supabase.from('announcements').delete().eq('id', id) } catch {}
  }

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-p900 tracking-tight flex items-center gap-2">
            <Megaphone size={20} className="text-p400" /> Announcements
          </h1>
          <p className="text-sm text-g600 mt-1">{unread} unread &middot; {announcements.length} total</p>
        </div>
        <button onClick={() => setShowModal(true)} className="px-4 py-2 bg-p600 text-white rounded-lg text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5">
          <Plus size={14} /> Post Announcement
        </button>
      </div>

      <div className="flex gap-2 mb-5">
        {['all', 'urgent', 'high', 'normal'].map(f => {
          const labels = { all: 'All', urgent: 'Urgent', high: 'Important', normal: 'Info' }
          const dotColors = { urgent: 'bg-red-600', high: 'bg-amber-600', normal: 'bg-green-600' }
          return (
            <button key={f} onClick={() => setFilter(f)} className={`px-3.5 py-1.5 rounded-full text-xs font-medium border-[1.5px] transition cursor-pointer flex items-center gap-1.5 ${filter === f ? 'border-p500 bg-p100 text-p700' : 'border-g200 bg-white text-g600'}`}>
              {f !== 'all' && <span className={`w-2 h-2 rounded-full ${dotColors[f]}`} />}
              {labels[f]}
            </button>
          )
        })}
        <button onClick={markAllRead} className="ml-auto px-3.5 py-1.5 rounded-full text-xs border-[1.5px] border-g200 bg-white text-g600 cursor-pointer hover:border-p300 flex items-center gap-1.5">
          <CheckCheck size={12} /> Mark all read
        </button>
      </div>

      <div className="flex flex-col gap-3">
        {loading && <div className="text-center py-12 text-g400">Loading...</div>}
        {!loading && filtered.length === 0 && (
          <div className="text-center py-12 text-g400">
            <Megaphone size={36} className="mx-auto mb-2 opacity-30" />
            No announcements
          </div>
        )}
        {filtered.map(a => {
          const uc = PRIORITY_CONFIG[a.priority] || PRIORITY_CONFIG.normal
          return (
            <div key={a.id} className={`${uc.bg} border-[1.5px] ${uc.border} rounded-xl p-5 transition hover:shadow-md relative ${a.is_pinned ? 'border-l-4' : ''} ${a.read ? 'opacity-75' : ''}`}>
              {a.is_pinned && <span className={`absolute top-3.5 right-3.5 text-[10px] font-semibold ${uc.badge} text-white px-2 py-0.5 rounded-full`}>PINNED</span>}
              {!a.read && <span className={`absolute top-5 ${a.is_pinned ? 'right-20' : 'right-3.5'} w-2 h-2 ${uc.dot} rounded-full`} />}
              <div className="flex items-start gap-3.5">
                <div className={`w-2.5 h-2.5 rounded-full ${uc.dot} shrink-0 mt-1.5`} />
                <div className="flex-1 min-w-0 cursor-pointer" onClick={() => toggleRead(a.id)}>
                  <div className={`text-[15px] ${a.read ? 'font-medium' : 'font-bold'} ${uc.text} mb-1.5 pr-16`}>{a.title}</div>
                  <div className={`text-sm ${uc.text} opacity-85 leading-relaxed mb-2.5`}>{a.body}</div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <div className="w-5 h-5 rounded-full bg-p600 text-white flex items-center justify-center text-[9px] font-bold shrink-0">{a.initials}</div>
                      <span className={`text-xs font-medium ${uc.text}`}>{a.author}</span>
                    </div>
                    <span className={`text-xs ${uc.text} opacity-60`}>{a.date}</span>
                    <span className={`text-[10px] font-semibold ${uc.badge} text-white px-2 py-0.5 rounded-full`}>{uc.label}</span>
                    {a.read
                      ? <span className={`text-[11px] ${uc.text} opacity-50 ml-auto flex items-center gap-1`}><CheckCheck size={12} /> Read</span>
                      : <span className={`text-[11px] font-semibold ml-auto text-p700`}>Unread</span>
                    }
                    <button onClick={(e) => { e.stopPropagation(); setShowDeleteConfirm(a.id) }} className="opacity-40 hover:opacity-100 transition cursor-pointer" title="Delete">
                      <Trash2 size={14} className="text-red-600" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-p900/40 z-50 flex items-center justify-center" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl p-7 w-[500px] shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-p900 flex items-center gap-2">
                <Megaphone size={18} className="text-p400" /> Post Announcement
              </h2>
              <button onClick={() => setShowModal(false)} className="text-g400 hover:text-p900 cursor-pointer"><X size={20} /></button>
            </div>
            <div className="mb-3.5">
              <label className="block text-[11px] font-semibold text-g400 uppercase tracking-wider mb-1.5">Title</label>
              <input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="Announcement title..." className="w-full px-3.5 py-2.5 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 text-p900" />
            </div>
            <div className="mb-3.5">
              <label className="block text-[11px] font-semibold text-g400 uppercase tracking-wider mb-1.5">Message</label>
              <textarea value={newBody} onChange={e => setNewBody(e.target.value)} rows={4} placeholder="Write your message..." className="w-full px-3.5 py-2.5 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 resize-none text-p900" />
            </div>
            <div className="mb-5">
              <label className="block text-[11px] font-semibold text-g400 uppercase tracking-wider mb-2">Priority</label>
              <div className="flex gap-2.5">
                {[
                  { val: 'urgent', label: 'Urgent',    border: 'border-red-300',   bg: 'bg-red-50',   color: 'text-red-600',   Icon: AlertCircle },
                  { val: 'high',   label: 'Important', border: 'border-amber-300', bg: 'bg-amber-50', color: 'text-amber-600', Icon: AlertTriangle },
                  { val: 'normal', label: 'Info',      border: 'border-green-300', bg: 'bg-green-50', color: 'text-green-600', Icon: Info },
                ].map(u => (
                  <label key={u.val} onClick={() => setNewPriority(u.val)} className={`flex items-center gap-2 cursor-pointer px-3.5 py-2.5 rounded-lg border-2 flex-1 transition ${newPriority === u.val ? `${u.border} ${u.bg}` : 'border-g200 bg-white'}`}>
                    <u.Icon size={14} className={u.color} />
                    <span className={`text-sm font-semibold ${u.color}`}>{u.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex gap-2.5 justify-end">
              <button onClick={() => setShowModal(false)} className="px-5 py-2.5 border-[1.5px] border-g200 bg-white rounded-lg text-sm text-g600 cursor-pointer hover:border-p300 transition">Cancel</button>
              <button onClick={postAnnouncement} disabled={!newTitle.trim() || !newBody.trim()} className="px-5 py-2.5 bg-p600 text-white rounded-lg text-sm font-medium cursor-pointer hover:bg-p700 transition disabled:opacity-50">
                Post
              </button>
            </div>
          </div>
        </div>
      )}

      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-p900/40 z-50 flex items-center justify-center" onClick={() => setShowDeleteConfirm(null)}>
          <div className="bg-white rounded-2xl p-7 w-[380px] shadow-2xl text-center" onClick={e => e.stopPropagation()}>
            <div className="w-13 h-13 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
              <Trash2 size={22} className="text-red-600" />
            </div>
            <h3 className="text-lg font-semibold text-p900 mb-2">Delete announcement?</h3>
            <p className="text-sm text-g600 mb-6">This will be permanently removed.</p>
            <div className="flex gap-2.5 justify-center">
              <button onClick={() => setShowDeleteConfirm(null)} className="px-5 py-2.5 border-[1.5px] border-g200 bg-white rounded-lg text-sm text-g600 cursor-pointer hover:border-p300 transition min-w-[100px]">Cancel</button>
              <button onClick={() => deleteAnnouncement(showDeleteConfirm)} className="px-5 py-2.5 bg-red-600 text-white rounded-lg text-sm font-medium cursor-pointer hover:bg-red-700 transition min-w-[100px]">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
