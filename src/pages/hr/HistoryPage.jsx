import { useEffect } from 'react'
import { ListOrdered } from 'lucide-react'
import { useHRStore } from '../../store/hrStore'

const STATUS_STYLES = {
  'On Time': 'bg-green-50 text-green-700',
  'Late': 'bg-amber-50 text-amber-800',
  'Approved': 'bg-p100 text-p700',
  'Pending': 'bg-blue-50 text-blue-700',
  'Rejected': 'bg-red-50 text-red-700',
}

export default function HistoryPage() {
  const history = useHRStore(s => s.history)
  const fetchHistory = useHRStore(s => s.fetchHistory)

  useEffect(() => { fetchHistory() }, [fetchHistory])

  const attendanceCount = history.filter(h => h.type === 'Attendance').length
  const leaveCount = history.filter(h => h.type !== 'Attendance').length
  const lateCount = history.filter(h => h.status === 'Late').length

  return (
    <div className="w-full">
      <h1 className="text-2xl font-semibold text-p900 tracking-tight mb-2 flex items-center gap-2">
        <ListOrdered size={22} className="text-p400" /> My History
      </h1>
      <p className="text-sm text-g600 mb-6">Attendance and leave log</p>

      {/* Summary stats */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        {[
          { n: history.length, label: 'Total Entries', cls: 'text-p600' },
          { n: attendanceCount, label: 'Attendance', cls: 'text-green-600' },
          { n: leaveCount, label: 'Leave Entries', cls: 'text-blue-600' },
          { n: lateCount, label: 'Late Arrivals', cls: 'text-amber-600' },
        ].map((s, i) => (
          <div key={i} className="bg-white border-[1.5px] border-g100 rounded-xl p-4 text-center">
            <div className={`text-2xl font-bold ${s.cls}`}>{s.n}</div>
            <div className="text-xs text-g400 mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-g100">
              {['Date', 'Type', 'Shift', 'Clock In', 'Clock Out', 'Hours', 'Break', 'Status'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-g400 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {history.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-g400">No history yet. Clock in or submit a leave request to see entries here.</td></tr>
            )}
            {history.map(h => (
              <tr key={h.id} className="border-b border-g100 last:border-0 hover:bg-g50 transition">
                <td className="px-4 py-3 text-sm font-medium text-p900">{h.date}</td>
                <td className="px-4 py-3 text-sm">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${h.type === 'Attendance' ? 'bg-g50 text-g600' : 'bg-p50 text-p600'}`}>{h.type}</span>
                </td>
                <td className="px-4 py-3 text-xs text-g400 tabular-nums">{h.shift || '--'}</td>
                <td className="px-4 py-3 text-sm tabular-nums">{h.in}</td>
                <td className="px-4 py-3 text-sm tabular-nums">{h.out}</td>
                <td className="px-4 py-3 text-sm font-medium">{h.hours}</td>
                <td className="px-4 py-3 text-sm text-g400">{h.breakTime || '--'}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${STATUS_STYLES[h.status] || 'bg-gray-100 text-gray-600'}`}>{h.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
