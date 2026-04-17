import { useState } from 'react'

const STATUS_STYLES = {
  draft: { bg: '#F3F4F6', text: '#6B7280', label: 'Draft' },
  sent: { bg: '#EFF6FF', text: '#2563EB', label: 'Sent' },
  paid: { bg: '#F0FDF4', text: '#16A34A', label: 'Paid' },
  overdue: { bg: '#FEF2F2', text: '#DC2626', label: 'Overdue' },
}

const CLIENT_DETAILS = {
  BCG: { name: 'Boston Consulting Group', address: 'King Hussein Business Park\nBuilding 12, Floor 3\nAmman 11953, Jordan', email: 'accounts@bcg-jordan.com' },
  ZLEND: { name: 'ZLEND Fintech', address: 'Abdali Boulevard\nTower 5, Suite 801\nAmman 11190, Jordan', email: 'finance@zlend.io' },
  Aramex: { name: 'Aramex International', address: 'Airport Road\nLogistics Hub, Building A\nAmman 11134, Jordan', email: 'ap@aramex.com' },
  'Arab Bank': { name: 'Arab Bank PLC', address: 'Shmeisani\nArab Bank HQ, 8th Floor\nAmman 11118, Jordan', email: 'procurement@arabbank.jo' },
  Umniah: { name: 'Umniah Mobile', address: 'University Street\nUmniah Tower\nAmman 11942, Jordan', email: 'vendor.payments@umniah.com' },
  'Jordan Telecom': { name: 'Jordan Telecom Group', address: 'Jabal Amman\nOrange Tower, Level 6\nAmman 11181, Jordan', email: 'accounts@orange.jo' },
}

const DEFAULT_LINES = [
  { desc: 'Software Development Services', qty: 1, unitPrice: 8000, taxPct: 16 },
  { desc: 'UI/UX Design Package', qty: 1, unitPrice: 3500, taxPct: 16 },
  { desc: 'Project Management', qty: 40, unitPrice: 25, taxPct: 16 },
]

function fmt(n) {
  return `JOD ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function fmtShort(n) {
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export default function InvoiceEditor({ invoice, onBack, isNew = false }) {
  const [editing, setEditing] = useState(isNew)
  const [lines, setLines] = useState(
    invoice
      ? [
          { desc: `${invoice.client} - Professional Services`, qty: 1, unitPrice: invoice.amount * 0.7, taxPct: 16 },
          { desc: 'Support & Maintenance', qty: 1, unitPrice: invoice.amount * 0.2, taxPct: 16 },
          { desc: 'Documentation & Training', qty: 1, unitPrice: invoice.amount * 0.1, taxPct: 16 },
        ]
      : DEFAULT_LINES
  )
  const [discount, setDiscount] = useState(0)
  const [notes, setNotes] = useState('Payment is due within 30 days. Please include the invoice number in your payment reference.\n\nBank: Arab Bank\nAccount: MAGS Group LLC\nIBAN: JO94 ARAB 1234 5678 9012 3456 78')

  const invoiceId = invoice?.id || 'INV-2026-NEW'
  const status = invoice?.status || 'draft'
  const style = STATUS_STYLES[status]
  const clientKey = invoice?.client || 'BCG'
  const clientInfo = CLIENT_DETAILS[clientKey] || CLIENT_DETAILS.BCG

  const subtotal = lines.reduce((s, l) => s + l.qty * l.unitPrice, 0)
  const taxTotal = lines.reduce((s, l) => s + (l.qty * l.unitPrice * l.taxPct) / 100, 0)
  const totalDue = subtotal - discount + taxTotal

  function updateLine(index, field, value) {
    setLines(prev => prev.map((l, i) => (i === index ? { ...l, [field]: value } : l)))
  }

  function addLine() {
    setLines(prev => [...prev, { desc: '', qty: 1, unitPrice: 0, taxPct: 16 }])
  }

  function removeLine(index) {
    if (lines.length > 1) {
      setLines(prev => prev.filter((_, i) => i !== index))
    }
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-7">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="w-9 h-9 flex items-center justify-center border-[1.5px] border-g200 rounded-xl bg-white text-g600 hover:border-p500 hover:text-p600 transition cursor-pointer text-lg"
          >
            &larr;
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold text-p900 tracking-tight">{invoiceId}</h1>
              <span
                className="inline-block text-xs px-2.5 py-1 rounded-full font-medium"
                style={{ backgroundColor: style.bg, color: style.text }}
              >
                {style.label}
              </span>
            </div>
            <p className="text-sm text-g600 mt-0.5">{clientInfo.name}</p>
          </div>
        </div>
        <div className="flex gap-2">
          {editing ? (
            <button
              onClick={() => setEditing(false)}
              className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer"
            >
              Save Invoice
            </button>
          ) : (
            <>
              <button
                onClick={() => setEditing(true)}
                className="px-4 py-2 border-[1.5px] border-g200 rounded-xl text-sm font-medium text-g600 bg-white hover:border-p500 hover:text-p600 transition cursor-pointer"
              >
                Edit
              </button>
              <button className="px-4 py-2 border-[1.5px] border-g200 rounded-xl text-sm font-medium text-g600 bg-white hover:border-p500 hover:text-p600 transition cursor-pointer">
                Print
              </button>
              <button className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer">
                Send
              </button>
            </>
          )}
        </div>
      </div>

      {/* Invoice Card */}
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-8">
        {/* Company Header */}
        <div className="flex justify-between items-start mb-8 pb-6 border-b border-g100">
          <div>
            <div className="flex items-center gap-1.5 mb-1">
              <span className="text-xl font-bold text-p600 tracking-tight">MAGS</span>
              <span className="text-[10px] text-p400 align-super">&trade;</span>
            </div>
            <div className="text-xs text-g400 leading-relaxed">
              MAGS Group LLC<br />
              King Abdullah II St, Building 42<br />
              Amman 11821, Jordan<br />
              info@magsgroup.com
            </div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-p900 tracking-tight mb-1">INVOICE</div>
            <div className="text-sm text-g600">{invoiceId}</div>
          </div>
        </div>

        {/* Grid: Invoice Details, Bill To, Dates */}
        <div className="grid grid-cols-3 gap-8 mb-8">
          {/* Invoice Details */}
          <div>
            <div className="text-xs font-semibold text-g400 uppercase tracking-wider mb-2">Invoice Details</div>
            <div className="text-sm text-p900 space-y-1">
              <div><span className="text-g400 w-20 inline-block">Number:</span> {invoiceId}</div>
              <div><span className="text-g400 w-20 inline-block">Status:</span> {style.label}</div>
              <div><span className="text-g400 w-20 inline-block">Currency:</span> JOD</div>
            </div>
          </div>

          {/* Bill To */}
          <div>
            <div className="text-xs font-semibold text-g400 uppercase tracking-wider mb-2">Bill To</div>
            <div className="text-sm text-p900 font-medium mb-1">{clientInfo.name}</div>
            <div className="text-xs text-g600 leading-relaxed whitespace-pre-line">{clientInfo.address}</div>
            <div className="text-xs text-p600 mt-1">{clientInfo.email}</div>
          </div>

          {/* Dates */}
          <div>
            <div className="text-xs font-semibold text-g400 uppercase tracking-wider mb-2">Dates</div>
            <div className="text-sm text-p900 space-y-1">
              <div><span className="text-g400 w-24 inline-block">Issue Date:</span> {invoice?.date || '2026-04-17'}</div>
              <div><span className="text-g400 w-24 inline-block">Due Date:</span> {invoice?.due || '2026-05-17'}</div>
              {invoice?.paidDate && (
                <div><span className="text-g400 w-24 inline-block">Paid Date:</span> {invoice.paidDate}</div>
              )}
            </div>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="border-[1.5px] border-g100 rounded-xl overflow-hidden mb-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-g50 border-b border-g100">
                <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Description</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider w-20">Qty</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider w-32">Unit Price</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider w-20">Tax %</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider w-32">Total</th>
                {editing && <th className="w-10" />}
              </tr>
            </thead>
            <tbody>
              {lines.map((line, i) => {
                const lineTotal = line.qty * line.unitPrice
                return (
                  <tr key={i} className="border-b border-g100 last:border-0">
                    <td className="px-4 py-3">
                      {editing ? (
                        <input
                          value={line.desc}
                          onChange={e => updateLine(i, 'desc', e.target.value)}
                          className="w-full px-2 py-1 border border-g200 rounded-lg text-sm text-p900 outline-none focus:border-p500"
                        />
                      ) : (
                        <span className="text-p900">{line.desc}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {editing ? (
                        <input
                          type="number"
                          value={line.qty}
                          onChange={e => updateLine(i, 'qty', Number(e.target.value))}
                          className="w-16 px-2 py-1 border border-g200 rounded-lg text-sm text-center text-p900 outline-none focus:border-p500"
                        />
                      ) : (
                        <span className="text-g600">{line.qty}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {editing ? (
                        <input
                          type="number"
                          value={line.unitPrice}
                          onChange={e => updateLine(i, 'unitPrice', Number(e.target.value))}
                          className="w-28 px-2 py-1 border border-g200 rounded-lg text-sm text-right text-p900 outline-none focus:border-p500"
                        />
                      ) : (
                        <span className="text-g600">{fmtShort(line.unitPrice)}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {editing ? (
                        <input
                          type="number"
                          value={line.taxPct}
                          onChange={e => updateLine(i, 'taxPct', Number(e.target.value))}
                          className="w-16 px-2 py-1 border border-g200 rounded-lg text-sm text-center text-p900 outline-none focus:border-p500"
                        />
                      ) : (
                        <span className="text-g600">{line.taxPct}%</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-p900">{fmtShort(lineTotal)}</td>
                    {editing && (
                      <td className="px-2 py-3 text-center">
                        <button
                          onClick={() => removeLine(i)}
                          className="text-g400 hover:text-red-500 cursor-pointer text-lg leading-none"
                          title="Remove line"
                        >
                          &times;
                        </button>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {editing && (
          <button
            onClick={addLine}
            className="mb-6 px-4 py-2 border-[1.5px] border-dashed border-g200 rounded-xl text-sm text-g600 hover:border-p500 hover:text-p600 transition cursor-pointer w-full text-center"
          >
            + Add Line Item
          </button>
        )}

        {/* Totals + Notes */}
        <div className="flex gap-8">
          {/* Notes */}
          <div className="flex-1">
            <div className="text-xs font-semibold text-g400 uppercase tracking-wider mb-2">Notes / Payment Instructions</div>
            {editing ? (
              <textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                rows={6}
                className="w-full px-4 py-3 border-[1.5px] border-g200 rounded-xl text-sm text-p900 outline-none focus:border-p500 resize-none leading-relaxed"
              />
            ) : (
              <div className="text-xs text-g600 leading-relaxed whitespace-pre-line bg-g50 rounded-xl p-4">
                {notes}
              </div>
            )}
          </div>

          {/* Totals */}
          <div className="w-[300px] shrink-0">
            <div className="bg-g50 rounded-xl p-5">
              <div className="flex justify-between mb-3">
                <span className="text-sm text-g600">Subtotal</span>
                <span className="text-sm font-medium text-p900">{fmt(subtotal)}</span>
              </div>
              <div className="flex justify-between mb-3 items-center">
                <span className="text-sm text-g600">Discount</span>
                {editing ? (
                  <input
                    type="number"
                    value={discount}
                    onChange={e => setDiscount(Number(e.target.value))}
                    className="w-28 px-2 py-1 border border-g200 rounded-lg text-sm text-right text-p900 outline-none focus:border-p500 bg-white"
                  />
                ) : (
                  <span className="text-sm font-medium text-p900">- {fmt(discount)}</span>
                )}
              </div>
              <div className="flex justify-between mb-3">
                <span className="text-sm text-g600">Tax (16%)</span>
                <span className="text-sm font-medium text-p900">{fmt(taxTotal)}</span>
              </div>
              <div className="h-px bg-g200 my-3" />
              <div className="flex justify-between">
                <span className="text-base font-bold text-p900">Total Due</span>
                <span className="text-base font-bold text-p700">{fmt(totalDue)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
