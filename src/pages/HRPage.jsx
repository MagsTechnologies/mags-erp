import { Outlet } from 'react-router-dom'
import Sidebar from '../components/layout/Sidebar'
import { Megaphone, Network, Clock, CalendarCheck, ListOrdered, CalendarClock } from 'lucide-react'

const HR_SIDEBAR = [
  { text: 'Announcements', to: '/hr/announcements', icon: <Megaphone size={16} /> },
  { text: 'Org Structure', to: '/hr/org', icon: <Network size={16} /> },
  { divider: true },
  { label: 'Time & Leave' },
  { text: 'Timesheet', to: '/hr/timesheet', icon: <Clock size={16} /> },
  { text: 'Shifts', to: '/hr/shifts', icon: <CalendarClock size={16} /> },
  { text: 'Leave Requests', to: '/hr/leave', icon: <CalendarCheck size={16} /> },
  { text: 'My History', to: '/hr/history', icon: <ListOrdered size={16} /> },
]

export default function HRPage() {
  return (
    <>
      <Sidebar label="People" items={HR_SIDEBAR} />
      <main className="flex-1 p-8 overflow-auto">
        <Outlet />
      </main>
    </>
  )
}
