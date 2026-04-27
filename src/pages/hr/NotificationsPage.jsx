import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bell, Inbox, Check, Trash2, FileSignature, ShieldCheck, AlertTriangle,
  Sparkles, LogOut, ShieldAlert,
} from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { useNotificationStore } from '../../store/notificationStore'

const ALL = '__all__'

const TYPE_META = {
  contract_expiring:   { label: 'Contract',   icon: FileSignature, tint: 'text-amber-600 bg-amber-50' },
  document_expiring:   { label: 'Document',   icon: ShieldCheck,   tint: 'text-amber-600 bg-amber-50' },
  document_sent:       { label: 'Document',   icon: ShieldCheck,   tint: 'text-blue-600 bg-blue-50' },
  issue_assigned:      { label: 'Issue',      icon: AlertTriangle, tint: 'text-rose-600 bg-rose-50' },
  issue_note:          { label: 'Issue',      icon: AlertTriangle, tint: 'text-blue-600 bg-blue-50' },
  compliance_alert:    { label: 'Compliance', icon: ShieldAlert,   tint: 'text-rose-700 bg-rose-100' },
  onboarding_assigned: { label: 'Onboarding', icon: Sparkles,      tint: 'text-p600 bg-p50' },
  onboarding_overdue:  { label: 'Onboarding', icon: Sparkles,      tint: 'text-amber-700 bg-amber-50' },
  clearance_stalled:   { label: 'Clearance',  icon: LogOut,        tint: 'text-amber-700 bg-amber-50' },
}

function fmtDateTime(d) {
  const dt = new Date(d)
  return dt.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function NotificationsPage() {
  const navigate = useNavigate()
  const employeeId = useAuthStore(s => s.profile?.id)
  const { items, unread, loaded, fetch, markRead, markAllRead, remove } = useNotificationStore()

  const [filter, setFilter] = useState(ALL)        // 'all' | 'unread' | <type>
  const [showRead, setShowRead] = useState(true)

  useEffect(() => {
    if (employeeId && !loaded) fetch(employeeId, 100)
  }, [employeeId, loaded])

  const types = useMemo(() => {
    const set = new Set(items.map(i => i.type).filter(Boolean))
    return Array.from(set)
  }, [items])

  const filtered = useMemo(() => {
    return items.filter(n => {
      if (filter === 'unread' && n.is_read) return false
      if (filter !== ALL && filter !== 'unread' && n.type !== filter) return false
      if (!showRead && n.is_read) return false
      return true
    })
  }, [items, filter, showRead])

  function open(n) {
    if (!n.is_read) markRead(n.id)
    if (n.link) navigate(n.link)
  }

  return (
    <div className="w-full max-w-4xl">
      <div className="flex justify-between items-start mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight flex items-center gap-2">
            <Bell size={22} className="text-p400" /> Notifications
          </h1>
          <p className="text-sm text-g600 mt-1">
            {items.length} total{unread > 0 ? ` · ${unread} unread` : ''}
          </p>
        </div>
        {unread > 0 && (
          <button
            onClick={() => markAllRead(employeeId)}
            className="px-4 py-2 border-[1.5px] border-g200 bg-white text-g700 rounded-xl text-sm font-medium hover:border-p400 transition cursor-pointer flex items-center gap-1.5"
          >
            <Check size={14} /> Mark all read
          </button>
        )}
      </div>

      {/* Filter chips */}
      <div className="flex flex-wrap gap-2 mb-5">
        <Chip active={filter === ALL}      onClick={() => setFilter(ALL)}>All</Chip>
        <Chip active={filter === 'unread'} onClick={() => setFilter('unread')}>Unread{unread > 0 ? ` (${unread})` : ''}</Chip>
        <span className="w-px bg-g200 mx-1" />
        {types.map(t => (
          <Chip key={t} active={filter === t} onClick={() => setFilter(t)}>
            {TYPE_META[t]?.label || t}
          </Chip>
        ))}
      </div>

      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        {!loaded ? (
          <div className="px-4 py-12 text-center text-sm text-g400">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="px-4 py-16 text-center">
            <Inbox size={32} className="text-g300 mx-auto mb-3" />
            <div className="text-base text-p900 font-medium mb-1">Nothing here</div>
            <div className="text-sm text-g500">
              {items.length === 0 ? "You don't have any notifications yet." : 'No matches for the current filter.'}
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-g100">
            {filtered.map(n => {
              const meta = TYPE_META[n.type] || { label: n.type || 'General', icon: Bell, tint: 'text-g600 bg-g50' }
              const Icon = meta.icon
              return (
                <li
                  key={n.id}
                  className={`group flex items-start gap-3 px-5 py-4 hover:bg-p50/40 transition ${n.is_read ? '' : 'bg-blue-50/30'}`}
                >
                  <button onClick={() => open(n)} className="flex items-start gap-3 flex-1 min-w-0 cursor-pointer text-left">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${meta.tint}`}>
                      <Icon size={16} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <span className="text-[10px] uppercase tracking-wider text-g400 font-semibold">{meta.label}</span>
                        <span className="text-[11px] text-g500">{fmtDateTime(n.created_at)}</span>
                      </div>
                      <div className={`text-sm ${n.is_read ? 'text-g700' : 'text-p900 font-semibold'}`}>{n.title}</div>
                      {n.message && (
                        <div className="text-xs text-g600 mt-0.5">{n.message}</div>
                      )}
                    </div>
                    {!n.is_read && <span className="w-2 h-2 rounded-full bg-p600 mt-2 shrink-0" />}
                  </button>
                  <div className="flex items-start gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition">
                    {!n.is_read && (
                      <button onClick={() => markRead(n.id)} title="Mark as read"
                        className="p-1.5 rounded-lg hover:bg-p100 text-g500 hover:text-p700 cursor-pointer">
                        <Check size={14} />
                      </button>
                    )}
                    <button onClick={() => remove(n.id)} title="Delete"
                      className="p-1.5 rounded-lg hover:bg-rose-100 text-g500 hover:text-rose-700 cursor-pointer">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

function Chip({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
        active ? 'bg-p600 text-white border-p600' : 'bg-white text-g700 border-g200 hover:border-p400'
      }`}
    >
      {children}
    </button>
  )
}
