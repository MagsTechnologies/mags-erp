import { useState } from 'react'

export default function LeavePage() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const duration = from && to ? Math.max(0, Math.round((new Date(to) - new Date(from)) / 86400000) + 1) : null

  return (
    <div>
      <h1 className="text-2xl font-semibold text-p900 tracking-tight mb-2">Leave Requests</h1>
      <p className="text-sm text-g600 mb-8">Submit and track your leave</p>

      <div className="grid grid-cols-3 gap-3 mb-5">
        {[
          { n: 14, label: 'Annual Leave', sub: 'days remaining', color: 'text-p600' },
          { n: 14, label: 'Sick Leave', sub: 'days remaining', color: 'text-p600' },
          { n: 14, label: 'Public Holidays', sub: 'this year', color: 'text-p600' },
        ].map((b, i) => (
          <div key={i} className="bg-white border-[1.5px] border-g100 rounded-xl p-4 text-center">
            <div className={`text-3xl font-bold ${b.color}`}>{b.n}</div>
            <div className="text-xs text-g400 mt-1">{b.label}</div>
            <div className="text-xs text-g600 mt-0.5">{b.sub}</div>
          </div>
        ))}
      </div>

      <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6">
        <h3 className="text-base font-semibold text-p900 mb-4">Submit Leave Request</h3>
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-g400 uppercase tracking-wider mb-1.5">Type</label>
            <select className="w-full px-3.5 py-2.5 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 bg-white">
              <option>Annual Leave</option><option>Sick Leave</option><option>Maternity Leave</option><option>Paternity Leave</option><option>Unpaid Leave</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-g400 uppercase tracking-wider mb-1.5">From</label>
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-full px-3.5 py-2.5 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-g400 uppercase tracking-wider mb-1.5">To</label>
            <input type="date" value={to} onChange={e => setTo(e.target.value)} className="w-full px-3.5 py-2.5 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-g400 uppercase tracking-wider mb-1.5">Duration</label>
            <div className="px-3.5 py-2.5 bg-p50 border-[1.5px] border-p100 rounded-lg text-sm text-p700 font-medium">
              {duration !== null ? `${duration} day${duration !== 1 ? 's' : ''}` : '-- days'}
            </div>
          </div>
        </div>
        <div className="mb-4">
          <label className="block text-xs font-semibold text-g400 uppercase tracking-wider mb-1.5">Reason</label>
          <textarea rows={3} placeholder="Optional reason..." className="w-full px-3.5 py-2.5 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 resize-none" />
        </div>
        <button className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer">Submit Request</button>
      </div>
    </div>
  )
}
