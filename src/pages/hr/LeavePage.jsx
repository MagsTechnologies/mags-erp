import { useState, useEffect } from 'react'
import { CalendarCheck, Send, Sun, HeartPulse, Flag } from 'lucide-react'
import { useHRStore } from '../../store/hrStore'

export default function LeavePage() {
  const [leaveType, setLeaveType] = useState('Annual Leave')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [reason, setReason] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const addLeaveEntry = useHRStore(s => s.addLeaveEntry)
  const balances = useHRStore(s => s.leaveBalances)
  const fetchLeaveBalances = useHRStore(s => s.fetchLeaveBalances)

  useEffect(() => { fetchLeaveBalances() }, [fetchLeaveBalances])

  const duration = from && to ? Math.max(0, Math.round((new Date(to) - new Date(from)) / 86400000) + 1) : null

  function handleSubmit() {
    if (!from || !to || !duration || duration <= 0) return
    addLeaveEntry(leaveType, from, to, duration)
    setSubmitted(true)
    setFrom(''); setTo(''); setReason('')
    setTimeout(() => setSubmitted(false), 3000)
  }

  return (
    <div className="w-full">
      <h1 className="text-2xl font-semibold text-p900 tracking-tight mb-2 flex items-center gap-2">
        <CalendarCheck size={22} className="text-p400" /> Leave Requests
      </h1>
      <p className="text-sm text-g600 mb-8">Submit and track your leave</p>

      <div className="grid grid-cols-3 gap-3 mb-5">
        {[
          { n: balances.annual, label: 'Annual Leave', sub: 'days remaining', Icon: Sun },
          { n: balances.sick, label: 'Sick Leave', sub: 'days remaining', Icon: HeartPulse },
          { n: balances.public, label: 'Public Holidays', sub: 'this year', Icon: Flag },
        ].map((b, i) => (
          <div key={i} className="bg-white border-[1.5px] border-g100 rounded-xl p-4 text-center">
            <b.Icon size={20} className="mx-auto text-p400 mb-1" />
            <div className="text-3xl font-bold text-p600">{b.n}</div>
            <div className="text-xs text-g400 mt-1">{b.label}</div>
            <div className="text-xs text-g600 mt-0.5">{b.sub}</div>
          </div>
        ))}
      </div>

      {submitted && (
        <div className="mb-4 px-4 py-3 bg-green-50 border border-green-200 rounded-xl text-sm text-green-700 font-medium">
          Leave request submitted successfully! Check "My History" to see the status.
        </div>
      )}

      <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6">
        <h3 className="text-base font-semibold text-p900 mb-4">Submit Leave Request</h3>
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-g400 uppercase tracking-wider mb-1.5">Type</label>
            <select value={leaveType} onChange={e => setLeaveType(e.target.value)} className="w-full px-3.5 py-2.5 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 bg-white">
              <option>Annual Leave</option><option>Sick Leave</option><option>Maternity Leave (70 days)</option><option>Paternity Leave (3 days)</option><option>Unpaid Leave</option><option>Other</option>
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
          <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} placeholder="Optional reason..." className="w-full px-3.5 py-2.5 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 resize-none" />
        </div>
        <button onClick={handleSubmit} disabled={!from || !to || !duration || duration <= 0} className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5">
          <Send size={14} /> Submit Request
        </button>
      </div>
    </div>
  )
}
