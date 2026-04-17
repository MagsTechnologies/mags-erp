const CLIENTS = [
  { name: 'Boston Consulting Group', short: 'BCG', invoices: 3, totalBilled: 37500, outstanding: 0, email: 'accounts@bcg-jordan.com', phone: '+962 6 555 1234' },
  { name: 'ZLEND Fintech', short: 'ZLEND', invoices: 2, totalBilled: 16400, outstanding: 8200, email: 'finance@zlend.io', phone: '+962 6 555 2345' },
  { name: 'Aramex International', short: 'Aramex', invoices: 4, totalBilled: 52000, outstanding: 18500, email: 'ap@aramex.com', phone: '+962 6 555 3456' },
  { name: 'Arab Bank PLC', short: 'Arab Bank', invoices: 1, totalBilled: 5600, outstanding: 5600, email: 'procurement@arabbank.jo', phone: '+962 6 555 4567' },
  { name: 'Umniah Mobile', short: 'Umniah', invoices: 2, totalBilled: 12800, outstanding: 6400, email: 'vendor.payments@umniah.com', phone: '+962 6 555 5678' },
  { name: 'Jordan Telecom Group', short: 'JT', invoices: 1, totalBilled: 9800, outstanding: 9800, email: 'accounts@orange.jo', phone: '+962 6 555 6789' },
]

function fmt(n) {
  return `JOD ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export default function ClientsView() {
  const totalClients = CLIENTS.length
  const totalBilled = CLIENTS.reduce((s, c) => s + c.totalBilled, 0)
  const totalOutstanding = CLIENTS.reduce((s, c) => s + c.outstanding, 0)

  return (
    <div>
      <div className="flex justify-between items-start mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight">Clients</h1>
          <p className="text-sm text-g600 mt-1">{totalClients} active clients</p>
        </div>
        <button className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer">
          + Add Client
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { label: 'Total Clients', value: totalClients },
          { label: 'Total Billed', value: fmt(totalBilled) },
          { label: 'Outstanding', value: fmt(totalOutstanding), color: 'text-amber-700' },
        ].map((s, i) => (
          <div key={i} className="bg-white border-[1.5px] border-g100 rounded-2xl p-5">
            <div className="text-xs text-g400 font-medium uppercase tracking-wider mb-2">{s.label}</div>
            <div className={`text-2xl font-bold tracking-tight ${s.color || 'text-p900'}`}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Client Cards */}
      <div className="grid grid-cols-2 gap-4">
        {CLIENTS.map((client, i) => {
          const initials = client.short.slice(0, 2).toUpperCase()
          return (
            <div key={i} className="bg-white border-[1.5px] border-g100 rounded-2xl p-6 hover:border-p300 transition cursor-pointer">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-p600 text-white flex items-center justify-center text-sm font-bold shrink-0">
                  {initials}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-base font-semibold text-p900 mb-0.5">{client.name}</div>
                  <div className="text-xs text-g400 mb-3">{client.email}</div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <div className="text-xs text-g400">Invoices</div>
                      <div className="text-sm font-bold text-p900">{client.invoices}</div>
                    </div>
                    <div>
                      <div className="text-xs text-g400">Total Billed</div>
                      <div className="text-sm font-bold text-p900">{fmt(client.totalBilled)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-g400">Outstanding</div>
                      <div className={`text-sm font-bold ${client.outstanding > 0 ? 'text-amber-700' : 'text-green-700'}`}>
                        {client.outstanding > 0 ? fmt(client.outstanding) : 'Settled'}
                      </div>
                    </div>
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
