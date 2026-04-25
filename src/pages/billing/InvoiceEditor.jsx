import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

const STATUS_STYLES = {
  draft: { bg: '#F3F4F6', text: '#6B7280', label: 'Draft' },
  sent: { bg: '#EFF6FF', text: '#2563EB', label: 'Sent' },
  paid: { bg: '#F0FDF4', text: '#16A34A', label: 'Paid' },
  overdue: { bg: '#FEF2F2', text: '#DC2626', label: 'Overdue' },
  partially_paid: { bg: '#FFFBEB', text: '#B45309', label: 'Partial' },
  cancelled: { bg: '#F3F4F6', text: '#9CA3AF', label: 'Cancelled' },
}

const BLANK_LINE = { description: '', quantity: 1, unit_price: 0 }

function fmt(n, currency = 'JOD') {
  return `${currency} ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function fmtShort(n) {
  return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function today() { return new Date().toISOString().slice(0, 10) }
function plusDays(iso, days) {
  const d = new Date(iso)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

export default function InvoiceEditor({ invoice, onBack, isNew = false }) {
  const [form, setForm] = useState({
    invoice_number: '',
    client_id: '',
    issue_date: today(),
    due_date: plusDays(today(), 30),
    tax_rate: 16,
    discount: 0,
    notes: 'Payment is due within 30 days. Please include the invoice number in your payment reference.',
    status: 'draft',
  })
  const [lines, setLines] = useState([{ ...BLANK_LINE }])
  const [clients, setClients] = useState([])
  const [editing, setEditing] = useState(isNew)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [invoiceId, setInvoiceId] = useState(null)

  useEffect(() => { loadClients() }, [])
  useEffect(() => {
    if (invoice?.id) {
      setInvoiceId(invoice.id)
      loadInvoice(invoice.id)
    } else if (isNew) {
      setForm(f => ({ ...f, invoice_number: `INV-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}` }))
    }
  }, [invoice?.id, isNew])

  async function loadClients() {
    try {
      const { data } = await supabase.from('clients').select('id, name, company').eq('is_active', true).order('name')
      setClients(data || [])
    } catch {}
  }

  async function loadInvoice(id) {
    try {
      const [invRes, linesRes] = await Promise.all([
        supabase.from('invoices').select('*, clients(id, name, company)').eq('id', id).single(),
        supabase.from('invoice_line_items').select('*').eq('invoice_id', id).order('sort_order'),
      ])
      if (invRes.data) {
        setForm({
          invoice_number: invRes.data.invoice_number,
          client_id: invRes.data.client_id,
          issue_date: invRes.data.issue_date,
          due_date: invRes.data.due_date,
          tax_rate: Number(invRes.data.tax_rate),
          discount: Number(invRes.data.discount),
          notes: invRes.data.notes || '',
          status: invRes.data.status,
        })
      }
      setLines(linesRes.data?.length ? linesRes.data.map(l => ({
        id: l.id, description: l.description, quantity: Number(l.quantity), unit_price: Number(l.unit_price),
      })) : [{ ...BLANK_LINE }])
    } catch (err) {
      console.error('loadInvoice failed', err)
    }
  }

  const subtotal = lines.reduce((s, l) => s + Number(l.quantity || 0) * Number(l.unit_price || 0), 0)
  const taxAmount = (subtotal - Number(form.discount || 0)) * (Number(form.tax_rate || 0) / 100)
  const total = subtotal - Number(form.discount || 0) + taxAmount

  function updateLine(index, field, value) {
    setLines(prev => prev.map((l, i) => (i === index ? { ...l, [field]: value } : l)))
  }
  function addLine() { setLines(prev => [...prev, { ...BLANK_LINE }]) }
  function removeLine(i) { setLines(prev => prev.filter((_, idx) => idx !== i).length ? prev.filter((_, idx) => idx !== i) : [{ ...BLANK_LINE }]) }

  async function save() {
    setError(''); setSaving(true)
    if (!form.client_id) { setError('Please select a client.'); setSaving(false); return }
    if (!form.invoice_number?.trim()) { setError('Invoice number is required.'); setSaving(false); return }

    const payload = {
      invoice_number: form.invoice_number.trim(),
      client_id: form.client_id,
      issue_date: form.issue_date,
      due_date: form.due_date,
      subtotal: Number(subtotal.toFixed(3)),
      tax_rate: Number(form.tax_rate),
      tax_amount: Number(taxAmount.toFixed(3)),
      discount: Number(form.discount),
      total: Number(total.toFixed(3)),
      notes: form.notes,
      status: form.status,
    }

    try {
      let id = invoiceId
      if (id) {
        const { error } = await supabase.from('invoices').update(payload).eq('id', id)
        if (error) throw error
        await supabase.from('invoice_line_items').delete().eq('invoice_id', id)
      } else {
        const { data, error } = await supabase.from('invoices').insert(payload).select().single()
        if (error) throw error
        id = data.id
        setInvoiceId(id)
      }
      const lineRows = lines
        .filter(l => l.description?.trim())
        .map((l, i) => ({
          invoice_id: id,
          description: l.description.trim(),
          quantity: Number(l.quantity || 0),
          unit_price: Number(l.unit_price || 0),
          amount: Number((Number(l.quantity || 0) * Number(l.unit_price || 0)).toFixed(3)),
          sort_order: i,
        }))
      if (lineRows.length > 0) {
        const { error } = await supabase.from('invoice_line_items').insert(lineRows)
        if (error) throw error
      }
      setEditing(false)
    } catch (err) {
      setError(err.message || 'Failed to save invoice')
    } finally {
      setSaving(false)
    }
  }

  async function sendInvoice() {
    if (!invoiceId) return
    try {
      await supabase.from('invoices').update({ status: 'sent' }).eq('id', invoiceId)
      setForm(f => ({ ...f, status: 'sent' }))
    } catch (err) { setError(err.message) }
  }

  async function markPaid() {
    if (!invoiceId) return
    const amount = prompt(`Payment amount (JOD)?`, String(total.toFixed(3)))
    if (!amount) return
    const method = prompt('Payment method (bank_transfer, cash, card)?', 'bank_transfer')
    try {
      await supabase.from('payments').insert({
        invoice_id: invoiceId,
        amount: Number(amount),
        payment_date: today(),
        payment_method: method || 'bank_transfer',
      })
      const paidTotal = Number(amount) >= Number(total.toFixed(3)) ? 'paid' : 'partially_paid'
      await supabase.from('invoices').update({ status: paidTotal, amount_paid: Number(amount) }).eq('id', invoiceId)
      setForm(f => ({ ...f, status: paidTotal }))
    } catch (err) { setError(err.message) }
  }

  const style = STATUS_STYLES[form.status] || STATUS_STYLES.draft
  const client = clients.find(c => c.id === form.client_id)

  return (
    <div>
      <div className="flex items-center justify-between mb-7">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="w-9 h-9 flex items-center justify-center border-[1.5px] border-g200 rounded-xl bg-white text-g600 hover:border-p500 hover:text-p600 transition cursor-pointer text-lg">&larr;</button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold text-p900 tracking-tight">{form.invoice_number || 'New Invoice'}</h1>
              <span className="inline-block text-xs px-2.5 py-1 rounded-full font-medium" style={{ backgroundColor: style.bg, color: style.text }}>{style.label}</span>
            </div>
            <p className="text-sm text-g600 mt-0.5">{client?.company || client?.name || 'No client selected'}</p>
          </div>
        </div>
        <div className="flex gap-2">
          {editing ? (
            <>
              <button onClick={() => { if (!invoiceId) onBack(); else { loadInvoice(invoiceId); setEditing(false) } }} className="px-4 py-2 border-[1.5px] border-g200 rounded-xl text-sm font-medium text-g600 bg-white hover:border-p500 hover:text-p600 transition cursor-pointer">Cancel</button>
              <button onClick={save} disabled={saving} className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer disabled:opacity-50">{saving ? 'Saving...' : 'Save Invoice'}</button>
            </>
          ) : (
            <>
              <button onClick={() => setEditing(true)} className="px-4 py-2 border-[1.5px] border-g200 rounded-xl text-sm font-medium text-g600 bg-white hover:border-p500 hover:text-p600 transition cursor-pointer">Edit</button>
              {form.status === 'draft' && invoiceId && (
                <button onClick={sendInvoice} className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer">Send</button>
              )}
              {(form.status === 'sent' || form.status === 'overdue' || form.status === 'partially_paid') && invoiceId && (
                <button onClick={markPaid} className="px-5 py-2.5 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition cursor-pointer">Record Payment</button>
              )}
            </>
          )}
        </div>
      </div>

      {error && <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{error}</div>}

      <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-8">
        <div className="grid grid-cols-3 gap-8 mb-8">
          <div>
            <div className="text-xs font-semibold text-g400 uppercase tracking-wider mb-2">Invoice Number</div>
            {editing ? (
              <input value={form.invoice_number} onChange={e => setForm(f => ({ ...f, invoice_number: e.target.value }))} className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm text-p900 outline-none focus:border-p500" />
            ) : <div className="text-sm text-p900 font-medium">{form.invoice_number}</div>}
          </div>
          <div>
            <div className="text-xs font-semibold text-g400 uppercase tracking-wider mb-2">Client</div>
            {editing ? (
              <select value={form.client_id} onChange={e => setForm(f => ({ ...f, client_id: e.target.value }))} className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm text-p900 outline-none focus:border-p500 bg-white">
                <option value="">Select client...</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.name}{c.company ? ` — ${c.company}` : ''}</option>)}
              </select>
            ) : <div className="text-sm text-p900 font-medium">{client?.name || '—'}<div className="text-xs text-g400">{client?.company}</div></div>}
          </div>
          <div>
            <div className="text-xs font-semibold text-g400 uppercase tracking-wider mb-2">Dates</div>
            {editing ? (
              <div className="flex flex-col gap-2">
                <label className="text-xs text-g400">Issue<input type="date" value={form.issue_date} onChange={e => setForm(f => ({ ...f, issue_date: e.target.value }))} className="ml-2 px-2 py-1 border border-g200 rounded text-sm outline-none focus:border-p500" /></label>
                <label className="text-xs text-g400">Due<input type="date" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} className="ml-2 px-2 py-1 border border-g200 rounded text-sm outline-none focus:border-p500" /></label>
              </div>
            ) : (
              <div className="text-sm text-p900 space-y-1">
                <div><span className="text-g400 w-20 inline-block">Issue:</span> {form.issue_date}</div>
                <div><span className="text-g400 w-20 inline-block">Due:</span> {form.due_date}</div>
              </div>
            )}
          </div>
        </div>

        <div className="border-[1.5px] border-g100 rounded-xl overflow-hidden mb-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-g50 border-b border-g100">
                <th className="text-left px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider">Description</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider w-20">Qty</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider w-32">Unit Price</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-g400 uppercase tracking-wider w-32">Total</th>
                {editing && <th className="w-10" />}
              </tr>
            </thead>
            <tbody>
              {lines.map((line, i) => {
                const lineTotal = Number(line.quantity || 0) * Number(line.unit_price || 0)
                return (
                  <tr key={i} className="border-b border-g100 last:border-0">
                    <td className="px-4 py-3">
                      {editing ? (
                        <input value={line.description} onChange={e => updateLine(i, 'description', e.target.value)} placeholder="Description..." className="w-full px-2 py-1 border border-g200 rounded-lg text-sm text-p900 outline-none focus:border-p500" />
                      ) : <span className="text-p900">{line.description || <span className="text-g300 italic">—</span>}</span>}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {editing ? (
                        <input type="number" value={line.quantity} onChange={e => updateLine(i, 'quantity', Number(e.target.value))} className="w-16 px-2 py-1 border border-g200 rounded-lg text-sm text-center text-p900 outline-none focus:border-p500" />
                      ) : <span className="text-g600">{line.quantity}</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {editing ? (
                        <input type="number" value={line.unit_price} onChange={e => updateLine(i, 'unit_price', Number(e.target.value))} className="w-28 px-2 py-1 border border-g200 rounded-lg text-sm text-right text-p900 outline-none focus:border-p500" />
                      ) : <span className="text-g600">{fmtShort(line.unit_price)}</span>}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-p900">{fmtShort(lineTotal)}</td>
                    {editing && <td className="px-2 py-3 text-center"><button onClick={() => removeLine(i)} className="text-g400 hover:text-red-500 cursor-pointer text-lg leading-none" title="Remove line">&times;</button></td>}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {editing && (
          <button onClick={addLine} className="mb-6 px-4 py-2 border-[1.5px] border-dashed border-g200 rounded-xl text-sm text-g600 hover:border-p500 hover:text-p600 transition cursor-pointer w-full text-center">+ Add Line Item</button>
        )}

        <div className="flex gap-8">
          <div className="flex-1">
            <div className="text-xs font-semibold text-g400 uppercase tracking-wider mb-2">Notes</div>
            {editing ? (
              <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={6} className="w-full px-4 py-3 border-[1.5px] border-g200 rounded-xl text-sm text-p900 outline-none focus:border-p500 resize-none leading-relaxed" />
            ) : <div className="text-xs text-g600 leading-relaxed whitespace-pre-line bg-g50 rounded-xl p-4">{form.notes || '—'}</div>}
          </div>
          <div className="w-[300px] shrink-0">
            <div className="bg-g50 rounded-xl p-5">
              <div className="flex justify-between mb-3"><span className="text-sm text-g600">Subtotal</span><span className="text-sm font-medium text-p900">{fmt(subtotal)}</span></div>
              <div className="flex justify-between mb-3 items-center">
                <span className="text-sm text-g600">Discount</span>
                {editing ? (
                  <input type="number" value={form.discount} onChange={e => setForm(f => ({ ...f, discount: Number(e.target.value) }))} className="w-28 px-2 py-1 border border-g200 rounded-lg text-sm text-right text-p900 outline-none focus:border-p500 bg-white" />
                ) : <span className="text-sm font-medium text-p900">- {fmt(form.discount)}</span>}
              </div>
              <div className="flex justify-between mb-3 items-center">
                <span className="text-sm text-g600">Tax {editing ? '' : `(${form.tax_rate}%)`}</span>
                {editing ? (
                  <input type="number" value={form.tax_rate} onChange={e => setForm(f => ({ ...f, tax_rate: Number(e.target.value) }))} className="w-20 px-2 py-1 border border-g200 rounded-lg text-sm text-right text-p900 outline-none focus:border-p500 bg-white" />
                ) : <span className="text-sm font-medium text-p900">{fmt(taxAmount)}</span>}
              </div>
              <div className="h-px bg-g200 my-3" />
              <div className="flex justify-between"><span className="text-base font-bold text-p900">Total Due</span><span className="text-base font-bold text-p700">{fmt(total)}</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
