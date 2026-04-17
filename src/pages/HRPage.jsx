import { Outlet } from 'react-router-dom'
import Sidebar from '../components/layout/Sidebar'

const HR_SIDEBAR = [
  { text: 'Home', to: '/hr', end: true, icon: '\u2302' },
  { text: 'Announcements', to: '/hr/announcements', icon: '\uD83D\uDCE2' },
  { text: 'Org Structure', to: '/hr/org', icon: '\uD83C\uDFE2' },
  { divider: true },
  { label: 'Time & Leave' },
  { text: 'Timesheet', to: '/hr/timesheet', icon: '\u23F0' },
  { text: 'Leave Requests', to: '/hr/leave', icon: '\uD83D\uDCC5' },
  { text: 'My History', to: '/hr/history', icon: '\uD83D\uDCCB' },
]

export default function HRPage() {
  return (
    <>
      <Sidebar label="People" items={HR_SIDEBAR} />
      <main className="flex-1 p-10 overflow-auto">
        <Outlet />
      </main>
    </>
  )
}
