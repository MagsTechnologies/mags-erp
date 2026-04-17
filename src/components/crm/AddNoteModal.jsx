import { useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function AddNoteModal({ contactId, isDemo, onClose, onSaved }) {
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!text.trim()) {
      setError('Please enter a note.')
      return
    }

    setSaving(true)

    // Demo mode - create locally
    if (isDemo || String(contactId).startsWith('demo-')) {
      const demoNote = {
        id: 'dn-' + Date.now(),
        contact_id: contactId,
        text: text.trim(),
        created_at: new Date().toISOString(),
      }
      onSaved(demoNote)
      return
    }

    try {
      const { data, error: err } = await supabase
        .from('crm_notes')
        .insert({
          contact_id: contactId,
          text: text.trim(),
        })
        .select()
        .single()

      if (err) throw err
      onSaved(data)
    } catch (err) {
      console.error('Note save error:', err)
      setError(err.message || 'Failed to save note. Check your Supabase connection.')
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4">
        {/* Header */}
        <div className="px-6 py-4 border-b border-g100 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-p900">Add Note</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-g400 hover:bg-g50 hover:text-p900 transition cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6">
          {error && (
            <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
              {error}
            </div>
          )}

          <label className="block text-xs font-semibold text-g400 uppercase tracking-wider mb-1.5">Note</label>
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Write your note here..."
            rows={5}
            className="w-full px-3.5 py-2.5 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none focus:border-p500 focus:ring-3 focus:ring-p600/10 placeholder:text-g400 resize-none leading-relaxed"
          />

          {/* Actions */}
          <div className="flex justify-end gap-3 mt-5">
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
              {saving ? 'Saving...' : 'Save Note'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
