import { useState } from 'react'

const DEMO_ANNOUNCEMENTS = [
  { id: 'a1', title: 'System Maintenance - Saturday 3AM', body: 'The MAGS portal will be down for scheduled maintenance on Saturday April 19, 2026 from 3:00 AM to 5:00 AM.', urgency: 'red', author: 'Hasan Darwish', initials: 'HD', date: 'Apr 16, 2026', pinned: true, read: false },
  { id: 'a2', title: 'Q2 Kick-off Meeting - All Hands', body: 'Join us for our Q2 all-hands meeting on Monday April 21, 2026 at 10:00 AM. Attendance is mandatory.', urgency: 'yellow', author: 'Rami Salihieh', initials: 'RS', date: 'Apr 15, 2026', pinned: true, read: false },
  { id: 'a3', title: 'New Leave Policy Effective May 1', body: 'Please review the updated Leave Policy 2026 document. Key changes include new maternity/paternity leave.', urgency: 'yellow', author: 'Hamzeh Al Yousef', initials: 'HY', date: 'Apr 14, 2026', pinned: false, read: false },
  { id: 'a4', title: 'ZLEND Project Milestone Achieved', body: 'Congratulations to the tech team - Phase 1 delivered on time. Client has signed off!', urgency: 'green', author: 'Rami Salihieh', initials: 'RS', date: 'Apr 12, 2026', pinned: false, read: true },
  { id: 'a5', title: 'Office WiFi Upgrade Complete', body: 'The office internet has been upgraded from 100Mbps to 500Mbps symmetric.', urgency: 'green', author: 'Merna', initials: 'ME', date: 'Apr 10, 2026', pinned: false, read: true },
  { id: 'a6', title: 'BCG Contract Renewal - Action Required', body: 'The BCG Jordan engagement contract is due for renewal on April 30.', urgency: 'red', author: 'Rami Salihieh', initials: 'RS', date: 'Apr 9, 2026', pinned: false, read: false },
]

const urgencyConfig = {
  red: { label: 'Urgent', bg: 'bg-red-50', border: 'border-red-200', dot: 'bg-red-600', text: 'text-red-900', badge: 'bg-red-600' },
  yellow: { label: 'Important', bg: 'bg-amber-50', border: 'border-amber-200', dot: 'bg-amber-600', text: 'text-amber-900', badge: 'bg-amber-600' },
  green: { label: 'Info', bg: 'bg-green-50', border: 'border-green-200', dot: 'bg-green-600', text: 'text-green-900', badge: 'bg-green-600' },
}

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState(DEMO_ANNOUNCEMENTS)
  const [filter, setFilter] = useState('all')

  const filtered = announcements.filter(a => filter === 'all' || a.urgency === filter)
  const unread = announcements.filter(a => !a.read).length

  const toggleRead = (id) => {
    setAnnouncements(prev => prev.map(a => a.id === id ? { ...a, read: !a.read } : a))
  }

  return (
    <div className="max-w-[800px]">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-p900 tracking-tight">Announcements</h1>
          <p className="text-sm text-g600 mt-1">{unread} unread &middot; {announcements.length} total</p>
        </div>
        <button className="px-4 py-2 bg-p600 text-white rounded-lg text-sm font-medium hover:bg-p700 transition cursor-pointer">+ Post Announcement</button>
      </div>

      <div className="flex gap-2 mb-5">
        {['all', 'red', 'yellow', 'green'].map(f => {
          const labels = { all: 'All', red: 'Urgent', yellow: 'Important', green: 'Info' }
          return (
            <button key={f} onClick={() => setFilter(f)} className={`px-3.5 py-1.5 rounded-full text-xs font-medium border-[1.5px] transition cursor-pointer ${filter === f ? 'border-p500 bg-p100 text-p700' : 'border-g200 bg-white text-g600'}`}>
              {labels[f]}
            </button>
          )
        })}
        <button onClick={() => setAnnouncements(prev => prev.map(a => ({ ...a, read: true })))} className="ml-auto px-3.5 py-1.5 rounded-full text-xs border-[1.5px] border-g200 bg-white text-g600 cursor-pointer hover:border-p300">
          Mark all read
        </button>
      </div>

      <div className="flex flex-col gap-3">
        {filtered.map(a => {
          const uc = urgencyConfig[a.urgency]
          return (
            <div key={a.id} onClick={() => toggleRead(a.id)} className={`${uc.bg} border-[1.5px] ${uc.border} rounded-xl p-5 cursor-pointer transition hover:shadow-md relative ${a.pinned ? 'border-l-4' : ''} ${a.read ? 'opacity-75' : ''}`}>
              {a.pinned && <span className={`absolute top-3.5 right-3.5 text-[10px] font-semibold ${uc.badge} text-white px-2 py-0.5 rounded-full`}>PINNED</span>}
              {!a.read && <span className={`absolute top-5 ${a.pinned ? 'right-20' : 'right-3.5'} w-2 h-2 ${uc.dot} rounded-full`} />}
              <div className="flex items-start gap-3.5">
                <div className={`w-2.5 h-2.5 rounded-full ${uc.dot} shrink-0 mt-1.5`} />
                <div className="flex-1 min-w-0">
                  <div className={`text-[15px] ${a.read ? 'font-medium' : 'font-bold'} ${uc.text} mb-1.5 pr-16`}>{a.title}</div>
                  <div className={`text-sm ${uc.text} opacity-85 leading-relaxed mb-2.5`}>{a.body}</div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <div className="w-5 h-5 rounded-full bg-p600 text-white flex items-center justify-center text-[9px] font-bold shrink-0">{a.initials}</div>
                      <span className={`text-xs font-medium ${uc.text}`}>{a.author}</span>
                    </div>
                    <span className={`text-xs ${uc.text} opacity-60`}>{a.date}</span>
                    <span className={`text-[10px] font-semibold ${uc.badge} text-white px-2 py-0.5 rounded-full`}>{uc.label}</span>
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
