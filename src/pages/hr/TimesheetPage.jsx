import { useState, useEffect } from 'react'
import { Clock, LogIn, LogOut, Coffee, ArrowLeft } from 'lucide-react'
import { useHRStore } from '../../store/hrStore'

function fmtTime(d) {
  let h = d.getHours(), m = d.getMinutes(), s = d.getSeconds()
  const ampm = h >= 12 ? 'PM' : 'AM'
  h = h % 12 || 12
  return `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s} ${ampm}`
}

function fmtDuration(ms) {
  if (!ms || ms <= 0) return '0h 0m 0s'
  const totalSec = Math.floor(ms / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  return `${h}h ${m}m ${s}s`
}

export default function TimesheetPage() {
  const [time, setTime] = useState(new Date())
  const { clockInAt, breakStartAt, totalBreakMs, clockIn, clockOut, startBreak, endBreak } = useHRStore()

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  const clockedIn = !!clockInAt
  const onBreak   = !!breakStartAt

  const now = Date.now()
  const liveBreakMs = totalBreakMs + (onBreak ? now - breakStartAt : 0)
  const liveWorkMs  = clockInAt ? (now - clockInAt) - liveBreakMs : 0

  const status = !clockedIn
    ? 'Not clocked in'
    : onBreak ? 'On break'
    : `Working — ${fmtDuration(liveWorkMs)}${liveWorkMs > 8 * 3600000 ? ' (Overtime)' : ''}`

  const toggleBreak = () => (onBreak ? endBreak() : startBreak())

  return (
    <div className="w-full">
      <h1 className="text-2xl font-semibold text-p900 tracking-tight mb-2 flex items-center gap-2">
        <Clock size={22} className="text-p400" /> Timesheet
      </h1>
      <p className="text-sm text-g600 mb-8">Track your daily attendance · also controllable from the top bar.</p>

      <div className="grid grid-cols-2 gap-6 mb-6">
        <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6">
          <h3 className="text-base font-semibold text-p900 mb-4">Live Clock</h3>
          <div className="text-5xl font-bold text-p900 tracking-tighter mb-1 tabular-nums">{fmtTime(time)}</div>
          <div className="text-sm text-g600 mb-5">{time.toLocaleDateString('en-JO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</div>
          <div className="flex gap-2.5 flex-wrap">
            <button onClick={clockIn} disabled={clockedIn} className="px-5 py-2.5 bg-p600 text-white rounded-lg text-sm font-medium hover:bg-p700 transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5">
              <LogIn size={14} /> Clock In
            </button>
            <button onClick={clockOut} disabled={!clockedIn} className="px-5 py-2.5 bg-rose-50 text-rose-700 border-[1.5px] border-rose-200 rounded-lg text-sm font-medium hover:bg-rose-100 transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5">
              <LogOut size={14} /> Clock Out
            </button>
            <button onClick={toggleBreak} disabled={!clockedIn} className="px-5 py-2.5 bg-g50 text-g600 border-[1.5px] border-g200 rounded-lg text-sm font-medium hover:border-p300 transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5">
              {onBreak ? <><ArrowLeft size={14} /> End Break</> : <><Coffee size={14} /> Start Break</>}
            </button>
          </div>
          <div className={`mt-3 text-xs px-3 py-2 rounded-lg font-medium ${onBreak ? 'bg-amber-50 text-amber-700' : clockedIn ? 'bg-green-50 text-green-700' : 'bg-g50 text-g400'}`}>
            {status}
          </div>
        </div>

        <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6">
          <h3 className="text-base font-semibold text-p900 mb-4">Today's Summary</h3>
          {[
            { label: 'Clock In', value: clockInAt ? fmtTime(new Date(clockInAt)) : '--' },
            { label: 'Clock Out', value: clockedIn ? 'Active' : '--' },
            { label: 'Break', value: liveBreakMs > 0 ? fmtDuration(liveBreakMs) : '--', live: onBreak },
            { label: 'Total Working', value: clockInAt ? fmtDuration(liveWorkMs) : '--', live: clockedIn && !onBreak, highlight: true },
          ].map((row, i) => (
            <div key={i} className="flex justify-between py-2.5 text-sm border-b border-g100 last:border-0">
              <span className="text-g600">{row.label}</span>
              <span className={`font-medium tabular-nums ${row.highlight ? 'text-p600 font-bold' : 'text-p900'} ${row.live ? 'animate-pulse' : ''}`}>{row.value}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs text-g400">Per Jordan Labour Law — standard working hours: 8hrs/day, 48hrs/week.</p>
    </div>
  )
}
