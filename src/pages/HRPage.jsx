import { useMemo } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from '../components/layout/Sidebar'
import { useAuthStore } from '../store/authStore'
import {
  Megaphone, Network, Clock, CalendarCheck, ListOrdered, CalendarClock,
  Users, FileSignature, ShieldCheck, LogOut, Sparkles, AlertTriangle,
} from 'lucide-react'

// `roles` controls visibility:
//   - undefined  → everyone
//   - ['admin','manager']  → staff only (employees won't see this link)
//   - ['admin']  → admins only
const HR_SIDEBAR = [
  { text: 'Announcements', to: '/hr/announcements', icon: <Megaphone size={16} /> },
  { text: 'Directory',     to: '/hr/directory',     icon: <Users size={16} /> },
  { text: 'Org Structure', to: '/hr/org',           icon: <Network size={16} /> },
  { divider: true },
  { label: 'Lifecycle' },
  { text: 'My Onboarding', to: '/hr/my-onboarding', icon: <Sparkles size={16} /> },
  { text: 'Onboardings',   to: '/hr/onboardings',   icon: <Sparkles size={16} />, roles: ['admin','manager'] },
  { divider: true,                                                                    roles: ['admin','manager'] },
  { label: 'Compliance',                                                              roles: ['admin','manager'] },
  { text: 'Contracts',     to: '/hr/contracts',     icon: <FileSignature size={16} />,roles: ['admin','manager'] },
  { text: 'Documents',     to: '/hr/documents',     icon: <ShieldCheck size={16} />,  roles: ['admin','manager'] },
  { text: 'Clearances',    to: '/hr/clearances',    icon: <LogOut size={16} />,       roles: ['admin','manager'] },
  { divider: true },
  { label: 'Cases' },
  { text: 'My Issues',           to: '/hr/my-issues', icon: <AlertTriangle size={16} /> },
  { text: 'Issues & Incidents',  to: '/hr/issues',    icon: <AlertTriangle size={16} />, roles: ['admin','manager'] },
  { divider: true },
  { label: 'Time & Leave' },
  { text: 'Timesheet',      to: '/hr/timesheet', icon: <Clock size={16} /> },
  { text: 'Shifts',         to: '/hr/shifts',    icon: <CalendarClock size={16} />, roles: ['admin','manager'] },
  { text: 'Leave Requests', to: '/hr/leave',     icon: <CalendarCheck size={16} /> },
  { text: 'My History',     to: '/hr/history',   icon: <ListOrdered size={16} /> },
]

// Strip role-restricted items, then collapse runs of dividers/labels left dangling.
function filterSidebar(items, role) {
  const visible = items.filter(it => !it.roles || it.roles.includes(role))

  const out = []
  for (let i = 0; i < visible.length; i++) {
    const it = visible[i]
    // Skip a section label if no link follows it before the next divider.
    if (it.label && !it.to && !it.onClick) {
      let hasContent = false
      for (let j = i + 1; j < visible.length; j++) {
        if (visible[j].divider) break
        if (visible[j].to || visible[j].onClick) { hasContent = true; break }
      }
      if (!hasContent) continue
    }
    // Skip back-to-back dividers.
    if (it.divider && (out[out.length - 1]?.divider)) continue
    out.push(it)
  }

  // Trim leading/trailing dividers.
  while (out.length && out[0].divider) out.shift()
  while (out.length && out[out.length - 1].divider) out.pop()

  return out
}

export default function HRPage() {
  const role = useAuthStore(s => s.profile?.role) || 'employee'
  const items = useMemo(() => filterSidebar(HR_SIDEBAR, role), [role])

  return (
    <>
      <Sidebar label="People" items={items} />
      <main className="flex-1 p-8 overflow-auto">
        <Outlet />
      </main>
    </>
  )
}
