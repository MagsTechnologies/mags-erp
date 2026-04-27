import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IconButton, Tooltip, Badge } from '@mui/material'
import {
  Bell, Check, FileSignature, ShieldCheck, AlertTriangle, Sparkles,
  LogOut, ShieldAlert, Inbox,
} from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { useNotificationStore } from '../../store/notificationStore'

function fmtRelative(d) {
  const dt = new Date(d)
  const diffSec = Math.floor((Date.now() - dt.getTime()) / 1000)
  if (diffSec < 60)        return 'just now'
  if (diffSec < 3600)      return `${Math.floor(diffSec / 60)}m ago`
  if (diffSec < 86400)     return `${Math.floor(diffSec / 3600)}h ago`
  if (diffSec < 86400 * 7) return `${Math.floor(diffSec / 86400)}d ago`
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

const TYPE_ICON = {
  contract_expiring:   FileSignature,
  document_expiring:   ShieldCheck,
  document_sent:       ShieldCheck,
  issue_assigned:      AlertTriangle,
  issue_note:          AlertTriangle,
  compliance_alert:    ShieldAlert,
  onboarding_assigned: Sparkles,
  onboarding_overdue:  Sparkles,
  clearance_stalled:   LogOut,
}

const TYPE_TINT = {
  contract_expiring:   'text-amber-600 bg-amber-50',
  document_expiring:   'text-amber-600 bg-amber-50',
  document_sent:       'text-blue-600 bg-blue-50',
  issue_assigned:      'text-rose-600 bg-rose-50',
  issue_note:          'text-blue-600 bg-blue-50',
  compliance_alert:    'text-rose-700 bg-rose-100',
  onboarding_assigned: 'text-p600 bg-p50',
  onboarding_overdue:  'text-amber-700 bg-amber-50',
  clearance_stalled:   'text-amber-700 bg-amber-50',
}

export default function NotificationsBell() {
  const navigate = useNavigate()
  const employeeId = useAuthStore(s => s.profile?.id)
  const { items, unread, loaded, fetch, subscribe, unsubscribe, markRead, markAllRead } = useNotificationStore()
  const [open, setOpen] = useState(false)
  const panelRef = useRef(null)
  const buttonRef = useRef(null)

  // Subscribe + initial fetch when we have an employee.
  useEffect(() => {
    if (!employeeId) return
    if (!loaded) fetch(employeeId)
    subscribe(employeeId)
    return () => unsubscribe()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeId])

  // Click-outside to close the panel.
  useEffect(() => {
    if (!open) return
    function onClick(e) {
      if (panelRef.current?.contains(e.target)) return
      if (buttonRef.current?.contains(e.target)) return
      setOpen(false)
    }
    window.addEventListener('mousedown', onClick)
    return () => window.removeEventListener('mousedown', onClick)
  }, [open])

  function handleClick(n) {
    setOpen(false)
    if (!n.is_read) markRead(n.id)
    if (n.link) navigate(n.link)
  }

  return (
    <div className="relative">
      <Tooltip title="Notifications">
        <IconButton
          ref={buttonRef}
          size="small"
          onClick={() => setOpen(o => !o)}
          sx={{ color: 'text.secondary' }}
        >
          <Badge
            badgeContent={unread}
            color="error"
            overlap="circular"
            sx={{ '& .MuiBadge-badge': { fontSize: 9, height: 16, minWidth: 16, padding: '0 4px' } }}
          >
            <Bell size={18} />
          </Badge>
        </IconButton>
      </Tooltip>

      {open && (
        <div
          ref={panelRef}
          className="absolute right-0 top-full mt-1 w-[380px] bg-white rounded-2xl shadow-2xl border border-g100 z-[1200] overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-g100">
            <div className="flex items-center gap-2">
              <Bell size={16} className="text-p400" />
              <span className="text-sm font-semibold text-p900">Notifications</span>
              {unread > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-rose-500 text-white font-semibold">
                  {unread} new
                </span>
              )}
            </div>
            {unread > 0 && (
              <button
                onClick={() => markAllRead(employeeId)}
                className="text-xs text-p600 hover:text-p700 cursor-pointer flex items-center gap-1"
              >
                <Check size={12} /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[440px] overflow-y-auto">
            {!loaded ? (
              <div className="px-4 py-8 text-center text-sm text-g400">Loading…</div>
            ) : items.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <Inbox size={28} className="text-g300 mx-auto mb-2" />
                <div className="text-sm text-p900 font-medium mb-0.5">You're all caught up</div>
                <div className="text-xs text-g500">Notifications will appear here as they arrive.</div>
              </div>
            ) : (
              <ul className="divide-y divide-g100">
                {items.slice(0, 12).map(n => {
                  const Icon = TYPE_ICON[n.type] || Bell
                  const tint = TYPE_TINT[n.type] || 'text-g600 bg-g50'
                  return (
                    <li key={n.id}>
                      <button
                        onClick={() => handleClick(n)}
                        className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-p50/40 transition cursor-pointer ${
                          n.is_read ? '' : 'bg-blue-50/30'
                        }`}
                      >
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${tint}`}>
                          <Icon size={16} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className={`text-sm truncate ${n.is_read ? 'text-g700' : 'text-p900 font-semibold'}`}>
                            {n.title}
                          </div>
                          {n.message && (
                            <div className="text-xs text-g500 truncate">{n.message}</div>
                          )}
                          <div className="text-[11px] text-g400 mt-0.5">{fmtRelative(n.created_at)}</div>
                        </div>
                        {!n.is_read && (
                          <span className="w-2 h-2 rounded-full bg-p600 mt-1.5 shrink-0" />
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="border-t border-g100 px-4 py-2.5">
            <button
              onClick={() => { setOpen(false); navigate('/hr/notifications') }}
              className="text-xs text-p600 hover:text-p700 cursor-pointer w-full text-center"
            >
              View all notifications →
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
