import { useState, useEffect } from 'react'
import { CalendarClock, Pencil, Check, X, Clock, AlertTriangle } from 'lucide-react'
import { useHRStore } from '../../store/hrStore'

const PRESET_SHIFTS = [
  { start: '06:30', end: '14:00', label: '6:30 AM - 2:00 PM' },
  { start: '09:00', end: '17:00', label: '9:00 AM - 5:00 PM' },
  { start: '14:00', end: '22:00', label: '2:00 PM - 10:00 PM' },
  { start: '18:30', end: '02:00', label: '6:30 PM - 2:00 AM' },
  { start: '22:00', end: '06:00', label: '10:00 PM - 6:00 AM' },
]

const DEPT_CLS = {
  Executive: 'bg-p100 text-p700',
  Technology: 'bg-blue-50 text-blue-700',
  Operations: 'bg-p100 text-p700',
  Legal: 'bg-amber-50 text-amber-800',
  Finance: 'bg-green-50 text-green-700',
  Sales: 'bg-rose-50 text-rose-700',
}

export default function ShiftsPage() {
  const shifts = useHRStore(s => s.shifts)
  const updateShift = useHRStore(s => s.updateShift)
  const fetchShifts = useHRStore(s => s.fetchShifts)
  const [editing, setEditing] = useState(null)
  const [editStart, setEditStart] = useState('')
  const [editEnd, setEditEnd] = useState('')
  const [filterDept, setFilterDept] = useState('all')
  const [search, setSearch] = useState('')

  useEffect(() => { fetchShifts() }, [fetchShifts])

  function startEdit(person) {
    setEditing(person.id || person.initials)
    setEditStart(person.shift.start)
    setEditEnd(person.shift.end)
  }

  function saveEdit(id) {
    const startH = parseInt(editStart.split(':')[0])
    const startM = parseInt(editStart.split(':')[1])
    const endH = parseInt(editEnd.split(':')[0])
    const endM = parseInt(editEnd.split(':')[1])
    const fmtAmPm = (h, m) => {
      const ampm = h >= 12 ? 'PM' : 'AM'
      const h12 = h % 12 || 12
      return `${h12}:${m < 10 ? '0' : ''}${m} ${ampm}`
    }
    const label = `${fmtAmPm(startH, startM)} - ${fmtAmPm(endH, endM)}`
    updateShift(id, { start: editStart, end: editEnd, label })
    setEditing(null)
  }

  function applyPreset(id, preset) {
    updateShift(id, { ...preset })
    setEditing(null)
  }

  const departments = [...new Set(shifts.map(s => s.dept))]
  const filtered = shifts.filter(s => {
    if (filterDept !== 'all' && s.dept !== filterDept) return false
    if (search && !s.name.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  // Check who's currently on shift (Jordan time simulation)
  const now = new Date()
  const currentHour = now.getHours()
  const currentMin = now.getMinutes()
  const currentMinutes = currentHour * 60 + currentMin

  function isOnShift(shift) {
    const [sh, sm] = shift.start.split(':').map(Number)
    const [eh, em] = shift.end.split(':').map(Number)
    const startMin = sh * 60 + sm
    const endMin = eh * 60 + em
    if (endMin < startMin) {
      // Overnight shift
      return currentMinutes >= startMin || currentMinutes < endMin
    }
    return currentMinutes >= startMin && currentMinutes < endMin
  }

  const onShiftCount = shifts.filter(s => isOnShift(s.shift)).length
  const eveningShiftCount = shifts.filter(s => s.shift.start === '18:30').length
  const dayShiftCount = shifts.filter(s => s.shift.start === '09:00').length

  return (
    <div className="w-full">
      <h1 className="text-2xl font-semibold text-p900 tracking-tight mb-2 flex items-center gap-2">
        <CalendarClock size={22} className="text-p400" /> Shifts
      </h1>
      <p className="text-sm text-g600 mb-6">Manage employee shift schedules &middot; Default: 6:30 PM - 2:00 AM (Jordan Time)</p>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        {[
          { n: shifts.length, label: 'Total Staff', sub: 'Assigned', cls: 'text-p600' },
          { n: onShiftCount, label: 'On Shift Now', sub: 'Currently working', cls: 'text-green-600' },
          { n: eveningShiftCount, label: 'Evening Shift', sub: '6:30 PM - 2:00 AM', cls: 'text-blue-600' },
          { n: dayShiftCount, label: 'Day Shift', sub: '9:00 AM - 5:00 PM', cls: 'text-amber-600' },
        ].map((s, i) => (
          <div key={i} className="bg-white border-[1.5px] border-g100 rounded-xl p-4 text-center">
            <div className={`text-2xl font-bold ${s.cls}`}>{s.n}</div>
            <div className="text-xs text-g400 mt-0.5">{s.label}</div>
            <div className="text-[10px] text-g400">{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-5 items-center flex-wrap">
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name..."
          className="px-3.5 py-2 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none w-[200px] focus:border-p500 placeholder:text-g400" />
        {['all', ...departments].map(d => (
          <button key={d} onClick={() => setFilterDept(d)}
            className={`px-3 py-1.5 border-[1.5px] rounded-full text-xs cursor-pointer transition ${filterDept === d ? 'border-p500 bg-p100 text-p700' : 'border-g200 bg-white text-g600'}`}>
            {d === 'all' ? 'All' : d}
          </button>
        ))}
      </div>

      {/* Shifts table */}
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-g100">
              {['Employee', 'Department', 'Shift', 'Start', 'End', 'Status', ''].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-g400 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map(person => {
              const onShift = isOnShift(person.shift)
              const rowKey = person.id || person.initials
              const isEditing = editing === rowKey
              const deptCls = DEPT_CLS[person.dept] || 'bg-gray-100 text-gray-600'

              return (
                <tr key={rowKey} className="border-b border-g100 last:border-0 hover:bg-g50 transition">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-p600 text-white flex items-center justify-center text-xs font-semibold shrink-0">{person.initials}</div>
                      <div>
                        <div className="text-sm font-medium text-p900">{person.name}</div>
                        <div className="text-[11px] text-g400">{person.role}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${deptCls}`}>{person.dept}</span>
                  </td>
                  <td className="px-4 py-3">
                    {isEditing ? (
                      <div className="flex flex-col gap-1.5">
                        <div className="flex gap-1 flex-wrap">
                          {PRESET_SHIFTS.map((p, i) => (
                            <button key={i} onClick={() => applyPreset(rowKey, p)}
                              className={`text-[10px] px-2 py-0.5 rounded-full border cursor-pointer transition ${person.shift.label === p.label ? 'bg-p100 border-p400 text-p700' : 'border-g200 text-g600 hover:border-p300'}`}>
                              {p.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <Clock size={12} className="text-g400" />
                        <span className="text-sm font-medium text-p900">{person.shift.label}</span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {isEditing ? (
                      <input type="time" value={editStart} onChange={e => setEditStart(e.target.value)}
                        className="px-2 py-1 border border-g200 rounded text-xs outline-none focus:border-p400 w-[90px]" />
                    ) : (
                      <span className="text-sm text-g600 tabular-nums">{person.shift.start}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {isEditing ? (
                      <input type="time" value={editEnd} onChange={e => setEditEnd(e.target.value)}
                        className="px-2 py-1 border border-g200 rounded text-xs outline-none focus:border-p400 w-[90px]" />
                    ) : (
                      <span className="text-sm text-g600 tabular-nums">{person.shift.end}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {onShift ? (
                      <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-green-50 text-green-700 flex items-center gap-1 w-fit">
                        <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" /> On Shift
                      </span>
                    ) : (
                      <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-g50 text-g400">Off Shift</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {isEditing ? (
                      <div className="flex gap-1">
                        <button onClick={() => saveEdit(rowKey)} className="text-p600 hover:text-p700 cursor-pointer p-1"><Check size={14} /></button>
                        <button onClick={() => setEditing(null)} className="text-g400 hover:text-p900 cursor-pointer p-1"><X size={14} /></button>
                      </div>
                    ) : (
                      <button onClick={() => startEdit(person)} className="text-g400 hover:text-p600 cursor-pointer p-1" title="Edit shift">
                        <Pencil size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Late arrival note */}
      <div className="mt-4 flex items-start gap-2 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-800">
        <AlertTriangle size={16} className="shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">Late policy:</span> Employees who clock in more than 15 minutes after their shift start time are marked as "Late" in My History. Default shift is 6:30 PM - 2:00 AM Jordan Time.
        </div>
      </div>
    </div>
  )
}
