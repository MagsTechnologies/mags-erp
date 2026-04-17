import { useState } from 'react'
import { supabase } from '../../lib/supabase'

const STAGES = [
  'New Lead',
  'Attempting Contact',
  'Contacted',
  'Qualified',
  'Presentation',
  'Decision Pending',
  'Closed Won',
  'Closed Lost',
]

const STATUSES = ['Active', 'Inactive', 'Closed']

export default function AddContactModal({ contact, onClose, onSaved }) {
  const isEdit = !!contact

  const [form, setForm] = useState({
    first_name: contact?.first_name || '',
    last_name: contact?.last_name || '',
    company: contact?.company || '',
    role: contact?.role || '',
    email: contact?.email || '',
    phone: contact?.phone || '',
    assigned_to: contact?.assigned_to || '',
    stage: contact?.stage || 'New Lead',
    status: contact?.status || 'Active',
  })

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function handleChange(e) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!form.first_name.trim() || !form.last_name.trim()) {
      setError('First name and last name are required.')
      return
    }

    setSaving(true)

    try {
      if (isEdit) {
        // Update existing contact
        if (String(contact.id).startsWith('demo-')) {
          // Demo mode - just return updated data
          onSaved({ ...contact, ...form })
          return
        }

        const { data, error: err } = await supabase
          .from('crm_contacts')
          .update(form)
          .eq('id', contact.id)
          .select()
          .single()

        if (err) throw err
        onSaved(data)
      } else {
        // Insert new contact
        const { error: err } = await supabase
          .from('crm_contacts')
          .insert(form)

        if (err) throw err
        onSaved()
      }
    } catch (err) {
      console.error('Save error:', err)
      setError(err.message || 'Failed to save contact. Check your Supabase connection.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-g100 flex items-center justify-between shrink-0">
          <h2 className="text-lg font-semibold text-p900">
            {isEdit ? 'Edit Contact' : 'Add New Contact'}
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-g400 hover:bg-g50 hover:text-p900 transition cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto">
          {error && (
            <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 mb-4">
            <Field label="First Name" name="first_name" value={form.first_name} onChange={handleChange} required />
            <Field label="Last Name" name="last_name" value={form.last_name} onChange={handleChange} required />
          </div>

          <div className="grid grid-cols-2 gap-4 mb-4">
            <Field label="Company" name="company" value={form.company} onChange={handleChange} />
            <Field label="Role" name="role" value={form.role} onChange={handleChange} />
          </div>

          <div className="grid grid-cols-2 gap-4 mb-4">
            <Field label="Email" name="email" type="email" value={form.email} onChange={handleChange} />
            <Field label="Phone" name="phone" value={form.phone} onChange={handleChange} />
          </div>

          <Field label="Assigned To" name="assigned_to" value={form.assigned_to} onChange={handleChange} className="mb-4" />

          <div className="grid grid-cols-2 gap-4 mb-6">
            <SelectField label="Stage" name="stage" value={form.stage} onChange={handleChange} options={STAGES} />
            <SelectField label="Status" name="status" value={form.status} onChange={handleChange} options={STATUSES} />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t border-g100">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 border-[1.5px] border-g200 rounded-xl text-sm font-medium text-g600 bg-white hover:border-p300 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : isEdit ? 'Update Contact' : 'Save Contact'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function Field({ label, className = '', ...props }) {
  return (
    <div className={className}>
      <label className="block text-xs font-semibold text-g400 uppercase tracking-wider mb-1.5">{label}</label>
      <input
        {...props}
        className="w-full px-3.5 py-2 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none focus:border-p500 focus:ring-3 focus:ring-p600/10 placeholder:text-g400"
      />
    </div>
  )
}

function SelectField({ label, options, ...props }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-g400 uppercase tracking-wider mb-1.5">{label}</label>
      <select
        {...props}
        className="w-full px-3.5 py-2 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none focus:border-p500 cursor-pointer"
      >
        {options.map(opt => (
          <option key={opt} value={opt}>{opt}</option>
        ))}
      </select>
    </div>
  )
}
