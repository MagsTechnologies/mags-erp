import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabase'

const TAGS = ['feature', 'bug', 'design', 'ops', 'research', 'legal']

const TAG_STYLES = {
  feature: 'bg-p100 text-p700',
  bug: 'bg-rose-50 text-rose-700',
  design: 'bg-fuchsia-50 text-fuchsia-700',
  ops: 'bg-green-50 text-green-700',
  research: 'bg-amber-50 text-amber-800',
  legal: 'bg-orange-50 text-orange-700',
}

const COLUMN_OPTIONS = [
  { key: 'backlog', label: 'Backlog' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'in_review', label: 'In Review' },
  { key: 'done', label: 'Done' },
]

export default function CardPanel({ card, projectId, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: '',
    tag: 'feature',
    assignee: '',
    column_id: '',
    column_key: '',
    due_date: '',
    notes: '',
  })
  const [columns, setColumns] = useState([])
  const [saving, setSaving] = useState(false)
  const panelRef = useRef(null)

  useEffect(() => {
    loadColumns()
  }, [projectId])

  useEffect(() => {
    if (card) {
      // Determine column_key from column_id if available
      const col = columns.find(c => c.id === card.column_id)
      setForm({
        title: card.title || '',
        tag: card.tag || 'feature',
        assignee: card.assignee || '',
        column_id: card.column_id || '',
        column_key: col?.key || '',
        due_date: card.due_date || '',
        notes: card.notes || '',
      })
    }
  }, [card, columns])

  // Close on Escape key
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function loadColumns() {
    try {
      const { data, error } = await supabase
        .from('kanban_columns')
        .select('*')
        .eq('project_id', projectId)
        .order('position')
      if (error) throw error
      if (data && data.length > 0) {
        setColumns(data)
      } else {
        // Use demo column definitions
        setColumns([
          { id: 'col-backlog', key: 'backlog', label: 'Backlog', position: 0 },
          { id: 'col-in_progress', key: 'in_progress', label: 'In Progress', position: 1 },
          { id: 'col-in_review', key: 'in_review', label: 'In Review', position: 2 },
          { id: 'col-done', key: 'done', label: 'Done', position: 3 },
        ])
      }
    } catch {
      setColumns([
        { id: 'col-backlog', key: 'backlog', label: 'Backlog', position: 0 },
        { id: 'col-in_progress', key: 'in_progress', label: 'In Progress', position: 1 },
        { id: 'col-in_review', key: 'in_review', label: 'In Review', position: 2 },
        { id: 'col-done', key: 'done', label: 'Done', position: 3 },
      ])
    }
  }

  function update(field, value) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  function handleColumnChange(colId) {
    const col = columns.find(c => c.id === colId)
    setForm(prev => ({ ...prev, column_id: colId, column_key: col?.key || '' }))
  }

  async function handleSave() {
    if (!form.title.trim()) return
    setSaving(true)

    const columnId = form.column_id || columns[0]?.id
    const payload = {
      title: form.title.trim(),
      tag: form.tag,
      assignee: form.assignee.trim(),
      column_id: columnId,
      due_date: form.due_date || null,
      notes: form.notes,
    }

    // Check if using demo data (column IDs start with "col-")
    const isDemo = String(columnId).startsWith('col-')

    if (isDemo) {
      // Demo mode: just close
      onSaved?.()
      return
    }

    try {
      if (card.id) {
        const { error } = await supabase
          .from('kanban_cards')
          .update(payload)
          .eq('id', card.id)
        if (error) throw error
      } else {
        payload.project_id = projectId
        payload.position = 999
        const { error } = await supabase
          .from('kanban_cards')
          .insert(payload)
        if (error) throw error
      }
      onSaved?.()
    } catch (err) {
      console.error('Failed to save card:', err)
    } finally {
      setSaving(false)
    }
  }

  const inputCls = 'w-full px-3.5 py-2.5 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none focus:border-p500 focus:ring-3 focus:ring-p600/10 placeholder:text-g400'
  const labelCls = 'block text-xs font-semibold text-g600 uppercase tracking-wider mb-1.5'

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/20 z-40"
        onClick={onClose}
      />

      {/* Panel */}
      <div
        ref={panelRef}
        className="fixed top-0 right-0 h-full w-[360px] bg-white border-l border-g100 shadow-2xl z-50 flex flex-col animate-slide-in"
        style={{ animation: 'slideIn 0.2s ease-out' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-g100">
          <h2 className="text-base font-semibold text-p900">
            {card?.id ? 'Edit Card' : 'New Card'}
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-g400 hover:bg-g50 hover:text-p900 transition cursor-pointer text-lg"
          >
            &times;
          </button>
        </div>

        {/* Form body */}
        <div className="flex-1 overflow-auto px-6 py-5 flex flex-col gap-4">
          {/* Title */}
          <div>
            <label className={labelCls}>Title</label>
            <input
              className={inputCls}
              placeholder="Card title..."
              value={form.title}
              onChange={e => update('title', e.target.value)}
              autoFocus
            />
          </div>

          {/* Tag */}
          <div>
            <label className={labelCls}>Tag</label>
            <div className="flex flex-wrap gap-1.5">
              {TAGS.map(tag => (
                <button
                  key={tag}
                  onClick={() => update('tag', tag)}
                  className={`px-3 py-1 rounded-full text-xs font-medium capitalize cursor-pointer transition border-[1.5px] ${
                    form.tag === tag
                      ? `${TAG_STYLES[tag]} border-current`
                      : 'bg-white text-g600 border-g200 hover:border-p300'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* Assignee */}
          <div>
            <label className={labelCls}>Assignee (initials)</label>
            <input
              className={inputCls}
              placeholder="e.g. HR, AS, MK"
              value={form.assignee}
              onChange={e => update('assignee', e.target.value.toUpperCase())}
              maxLength={3}
            />
          </div>

          {/* Column */}
          <div>
            <label className={labelCls}>Column</label>
            <select
              className={inputCls + ' cursor-pointer'}
              value={form.column_id}
              onChange={e => handleColumnChange(e.target.value)}
            >
              <option value="">Select column...</option>
              {columns.map(col => (
                <option key={col.id} value={col.id}>
                  {col.label}
                </option>
              ))}
            </select>
          </div>

          {/* Due date */}
          <div>
            <label className={labelCls}>Due Date</label>
            <input
              type="date"
              className={inputCls + ' cursor-pointer'}
              value={form.due_date}
              onChange={e => update('due_date', e.target.value)}
            />
          </div>

          {/* Notes */}
          <div>
            <label className={labelCls}>Notes / Checklist</label>
            <textarea
              className={inputCls + ' min-h-[120px] resize-y'}
              placeholder="Add notes, checklists, or details..."
              value={form.notes}
              onChange={e => update('notes', e.target.value)}
            />
          </div>
        </div>

        {/* Footer actions */}
        <div className="px-6 py-4 border-t border-g100 flex gap-3">
          <button
            onClick={handleSave}
            disabled={saving || !form.title.trim()}
            className="flex-1 px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
          <button
            onClick={onClose}
            className="px-5 py-2.5 border-[1.5px] border-g200 rounded-xl text-sm font-medium text-g600 hover:border-p300 hover:text-p600 transition cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>

      {/* Slide-in animation */}
      <style>{`
        @keyframes slideIn {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
      `}</style>
    </>
  )
}
