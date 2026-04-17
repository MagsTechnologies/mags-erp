import { useState, useEffect } from 'react'

function fmtTime(d) {
  let h = d.getHours(), m = d.getMinutes(), s = d.getSeconds()
  const ampm = h >= 12 ? 'PM' : 'AM'
  h = h % 12 || 12
  return `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s} ${ampm}`
}

export default function TimesheetPage() {
  const [time, setTime] = useState(new Date())
  const [clockedIn, setClockedIn] = useState(false)
  const [clockInTime, setClockInTime] = useState(null)
  const [onBreak, setOnBreak] = useState(false)
  const [summary, setSummary] = useState({ in: '--', out: '--', break: '--', total: '--' })

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  const clockIn = () => {
    setClockedIn(true)
    setClockInTime(Date.now())
    setSummary(p => ({ ...p, in: fmtTime(new Date()) }))
  }

  const clockOut = () => {
    setClockedIn(false)
    const total = Math.floor((Date.now() - clockInTime) / 60000)
    setSummary(p => ({ ...p, out: fmtTime(new Date()), total: `${Math.floor(total / 60)}h ${total % 60}m` }))
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-p900 tracking-tight mb-2">Timesheet</h1>
      <p className="text-sm text-g600 mb-8">Track your daily attendance</p>

      <div className="grid grid-cols-2 gap-6 mb-6">
        <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6">
          <h3 className="text-base font-semibold text-p900 mb-4">Live Clock</h3>
          <div className="text-5xl font-bold text-p900 tracking-tighter mb-1 tabular-nums">{fmtTime(time)}</div>
          <div className="text-sm text-g600 mb-5">{time.toLocaleDateString('en-JO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</div>
          <div className="flex gap-2.5 flex-wrap">
            <button onClick={clockIn} disabled={clockedIn} className="px-5 py-2.5 bg-p600 text-white rounded-lg text-sm font-medium hover:bg-p700 transition disabled:opacity-50 cursor-pointer">Clock In</button>
            <button onClick={clockOut} disabled={!clockedIn} className="px-5 py-2.5 bg-rose-50 text-rose-700 border-[1.5px] border-rose-200 rounded-lg text-sm font-medium hover:bg-rose-100 transition disabled:opacity-50 cursor-pointer">Clock Out</button>
            <button className="px-5 py-2.5 bg-g50 text-g600 border-[1.5px] border-g200 rounded-lg text-sm font-medium hover:border-p300 transition cursor-pointer">
              {onBreak ? 'End Break' : 'Start Break'}
            </button>
          </div>
          <div className="mt-3 text-xs text-g400 px-3 py-2 bg-g50 rounded-lg">
            {clockedIn ? 'Working...' : 'Not clocked in'}
          </div>
        </div>
        <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6">
          <h3 className="text-base font-semibold text-p900 mb-4">Today's Summary</h3>
          {Object.entries(summary).map(([k, v]) => (
            <div key={k} className="flex justify-between py-2 text-sm border-b border-g100 last:border-0">
              <span className="text-g600 capitalize">{k === 'in' ? 'Clock In' : k === 'out' ? 'Clock Out' : k.charAt(0).toUpperCase() + k.slice(1)}</span>
              <span className="text-p900 font-medium">{v}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs text-g400">Per Jordan Labour Law - standard working hours: 8hrs/day, 48hrs/week.</p>
    </div>
  )
}
