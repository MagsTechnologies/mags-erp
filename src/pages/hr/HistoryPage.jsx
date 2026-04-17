export default function HistoryPage() {
  const history = [
    { date: 'Apr 15, 2026', type: 'Attendance', in: '9:02 AM', out: '6:05 PM', hours: '9.0h', status: 'On Time', statusCls: 'bg-green-50 text-green-700' },
    { date: 'Apr 14, 2026', type: 'Attendance', in: '8:55 AM', out: '5:58 PM', hours: '9.0h', status: 'On Time', statusCls: 'bg-green-50 text-green-700' },
    { date: 'Apr 13, 2026', type: 'Annual Leave', in: '--', out: '--', hours: '--', status: 'Approved', statusCls: 'bg-p100 text-p700' },
    { date: 'Apr 10, 2026', type: 'Attendance', in: '9:30 AM', out: '6:00 PM', hours: '8.5h', status: 'Late', statusCls: 'bg-amber-50 text-amber-800' },
  ]

  return (
    <div>
      <h1 className="text-2xl font-semibold text-p900 tracking-tight mb-2">My History</h1>
      <p className="text-sm text-g600 mb-8">Attendance and leave log</p>
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl overflow-hidden">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-g100">
              {['Date', 'Type', 'In', 'Out', 'Hours', 'Status'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-g400 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {history.map((h, i) => (
              <tr key={i} className="border-b border-g100 last:border-0">
                <td className="px-4 py-3 text-sm">{h.date}</td>
                <td className="px-4 py-3 text-sm">{h.type}</td>
                <td className="px-4 py-3 text-sm">{h.in}</td>
                <td className="px-4 py-3 text-sm">{h.out}</td>
                <td className="px-4 py-3 text-sm">{h.hours}</td>
                <td className="px-4 py-3"><span className={`text-xs font-medium px-2 py-0.5 rounded-full ${h.statusCls}`}>{h.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
