import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Building2, Plus, X } from 'lucide-react'

const BLANK = { name: '', company: '', email: '', phone: '', tax_id: '', billing_address: '', city: '', country: 'Jordan', payment_terms: 30 }

function fmt(n, currency = 'JOD') {
  return `${currency} ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export default function ClientsView() {
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ ...BLANK })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState(null)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('clients')
        .select(`*, invoices(id, total, amount_paid, status)`)
        .eq('is_active', true)
        .order('name')
      if (error) throw error
      setClients((data || []).map(c => {
        const invoices = c.invoices || []
        const totalBilled = invoices.reduce((s, i) => s + Number(i.total || 0), 0)
        const outstanding = invoices
          .filter(i => ['sent', 'overdue', 'partially_paid'].includes(i.status))
          .reduce((s, i) => s + Math.max(0, Number(i.total || 0) - Number(i.amount_paid || 0)), 0)
        return { ...c, totalBilled, outstanding, invoiceCount: invoices.length }
      }))
    } catch (err) {
      console.error('load clients failed', err)
      setClients([])
    } finally {
      setLoading(false)
    }
  }

  function startEdit(c) {
    setEditingId(c.id)
    setForm({
      name: c.name || '', company: c.company || '', email: c.email || '', phone: c.phone || '',
      tax_id: c.tax_id || '', billing_address: c.billing_address || '', city: c.city || '',
      country: c.country || 'Jordan', payment_terms: c.payment_terms || 30,
    })
    setShowAdd(true)
  }

  async function save() {
    setError('')
    if (!form.name.trim()) { setError('Name is required'); return }
    setSaving(true)
    try {
      if (editingId) {
        const { error } = await supabase.from('clients').update(form).eq('id', editingId)
        if (error) throw error
      } else {
        const { error } = await supabase.from('clients').insert({ ...form, is_active: true })
        if (error) throw error
      }
      setShowAdd(false); setEditingId(null); setForm({ ...BLANK })
      load()
    } catch (err) {
      setError(err.message || 'Failed to save client')
    } finally {
      setSaving(false)
    }
  }

  const totalClients = clients.length
  const totalBilled = clients.reduce((s, c) => s + (c.totalBilled || 0), 0)
  const totalOutstanding = clients.reduce((s, c) => s + (c.outstanding || 0), 0)

  return (
    <div>
      <div className="flex justify-between items-start mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight">Clients</h1>
          <p className="text-sm text-g600 mt-1">{totalClients} active client{totalClients !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={() => { setEditingId(null); setForm({ ...BLANK }); setShowAdd(true) }} className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5">
          <Plus size={14} /> Add Client
        </button>
      </div>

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

      <div className="grid grid-cols-2 gap-4">
        {!loading && clients.length === 0 && (
          <div className="col-span-2 text-center py-16 bg-white border-[1.5px] border-g100 rounded-2xl">
            <Building2 size={40} className="text-g200 mx-auto mb-2" />
            <div className="text-sm font-medium text-p900 mb-1">No clients yet</div>
            <div className="text-xs text-g400 mb-3">Add your first client to start creating invoices.</div>
            <button onClick={() => { setEditingId(null); setForm({ ...BLANK }); setShowAdd(true) }} className="inline-flex items-center gap-1.5 px-4 py-2 bg-p600 text-white rounded-lg text-xs font-medium hover:bg-p700 cursor-pointer"><Plus size={12} /> Add Client</button>
          </div>
        )}
        {clients.map(client => {
          const initials = (client.name || '').split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase() || '??'
          return (
            <div key={client.id} onClick={() => startEdit(client)} className="bg-white border-[1.5px] border-g100 rounded-2xl p-6 hover:border-p300 transition cursor-pointer">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-p600 text-white flex items-center justify-center text-sm font-bold shrink-0">{initials}</div>
                <div className="flex-1 min-w-0">
                  <div className="text-base font-semibold text-p900 mb-0.5">{client.name}</div>
                  <div className="text-xs text-g400 mb-3">{client.email || client.company || '—'}</div>
                  <div className="grid grid-cols-3 gap-3">
                    <div><div className="text-xs text-g400">Invoices</div><div className="text-sm font-bold text-p900">{client.invoiceCount || 0}</div></div>
                    <div><div className="text-xs text-g400">Total Billed</div><div className="text-sm font-bold text-p900">{fmt(client.totalBilled)}</div></div>
                    <div><div className="text-xs text-g400">Outstanding</div><div className={`text-sm font-bold ${client.outstanding > 0 ? 'text-amber-700' : 'text-green-700'}`}>{client.outstanding > 0 ? fmt(client.outstanding) : 'Settled'}</div></div>
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {showAdd && (
        <div className="fixed inset-0 bg-p900/40 z-50 flex items-center justify-center p-4" onClick={() => setShowAdd(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-p900">{editingId ? 'Edit Client' : 'New Client'}</h2>
              <button onClick={() => setShowAdd(false)} className="text-g400 hover:text-p900 cursor-pointer"><X size={20} /></button>
            </div>
            {error && <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{error}</div>}
            <div className="grid grid-cols-2 gap-3">
              {[
                ['name', 'Name *'], ['company', 'Company'],
                ['email', 'Email'], ['phone', 'Phone'],
                ['tax_id', 'Tax ID'], ['payment_terms', 'Payment terms (days)'],
              ].map(([k, l]) => (
                <div key={k}>
                  <label className="block text-[11px] font-semibold text-g400 uppercase tracking-wider mb-1.5">{l}</label>
                  <input value={form[k] ?? ''} onChange={e => setForm(f => ({ ...f, [k]: k === 'payment_terms' ? Number(e.target.value) : e.target.value }))}
                    type={k === 'payment_terms' ? 'number' : 'text'} className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 text-p900" />
                </div>
              ))}
              <div className="col-span-2">
                <label className="block text-[11px] font-semibold text-g400 uppercase tracking-wider mb-1.5">Billing address</label>
                <textarea value={form.billing_address} onChange={e => setForm(f => ({ ...f, billing_address: e.target.value }))} rows={2} className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 text-p900 resize-none" />
              </div>
              <div><label className="block text-[11px] font-semibold text-g400 uppercase tracking-wider mb-1.5">City</label>
                <input value={form.city} onChange={e => setForm(f => ({ ...f, city: e.target.value }))} className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 text-p900" /></div>
              <div><label className="block text-[11px] font-semibold text-g400 uppercase tracking-wider mb-1.5">Country</label>
                <input value={form.country} onChange={e => setForm(f => ({ ...f, country: e.target.value }))} className="w-full px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 text-p900" /></div>
            </div>
            <div className="flex gap-2.5 justify-end mt-5">
              <button onClick={() => setShowAdd(false)} className="px-5 py-2.5 border-[1.5px] border-g200 bg-white rounded-lg text-sm text-g600 cursor-pointer hover:border-p300 transition">Cancel</button>
              <button onClick={save} disabled={saving} className="px-5 py-2.5 bg-p600 text-white rounded-lg text-sm font-medium cursor-pointer hover:bg-p700 transition disabled:opacity-50">{saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Client'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
