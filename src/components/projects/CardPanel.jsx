import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import { X, Plus, Trash2, Square, CheckSquare } from 'lucide-react'

const TAGS = ['feature', 'bug', 'design', 'ops', 'research', 'legal']

const TAG_STYLES = {
  feature: 'bg-p100 text-p700',
  bug: 'bg-rose-50 text-rose-700',
  design: 'bg-fuchsia-50 text-fuchsia-700',
  ops: 'bg-green-50 text-green-700',
  research: 'bg-amber-50 text-amber-800',
  legal: 'bg-orange-50 text-orange-700',
}

export default function CardPanel({ card, projectId, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: '',
    tag: 'feature',
    assignee: '',
    column_id: '',
    column_key: '',
    due_date: '',
  })
  const [checklist, setChecklist] = useState([])
  const [newNote, setNewNote] = useState('')
  const [columns, setColumns] = useState([])
  const [team, setTeam] = useState([])
  const [saving, setSaving] = useState(false)
  const noteInputRef = useRef(null)

  useEffect(() => {
    loadColumns()
    loadTeam()
  }, [projectId])

  useEffect(() => {
    if (card) {
      const col = columns.find(c => c.id === card.column_id)
      setForm({
        title: card.title || '',
        tag: card.tag || 'feature',
        assignee: card.assignee || '',
        column_id: card.column_id || '',
        column_key: col?.key || '',
        due_date: card.due_date || '',
      })
      // Parse checklist from card.checklist (JSONB array) or card.notes (string fallback)
      if (card.checklist && Array.isArray(card.checklist)) {
        setChecklist(card.checklist)
      } else if (card.notes) {
        // Convert plain text notes to checklist items
        const lines = card.notes.split('\n').filter(l => l.trim())
        setChecklist(lines.map((text, i) => ({
          id: 'n' + Date.now() + i,
          text: text.replace(/^[-*\[\]x ]+/i, '').trim(),
          done: text.includes('[x]') || text.includes('[X]'),
        })))
      } else {
        setChecklist([])
      }
    }
  }, [card, columns])

  useEffect(() => {
    function onKey(e) { if (e.key === 'Escape') onClose() }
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
      setColumns(data || [])
    } catch {
      setColumns([])
    }
  }

  async function loadTeam() {
    try {
      const { data, error } = await supabase
        .from('employees')
        .select('id, first_name, last_name, job_title')
        .eq('status', 'active')
        .order('first_name')
      if (error) throw error
      setTeam((data || []).map(e => ({
        id: e.id,
        initials: ((e.first_name?.[0] || '') + (e.last_name?.[0] || '')).toUpperCase() || '??',
        name: `${e.first_name || ''} ${e.last_name || ''}`.trim(),
        role: e.job_title || '',
      })))
    } catch {
      setTeam([])
    }
  }

  function update(field, value) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  function handleColumnChange(colId) {
    const col = columns.find(c => c.id === colId)
    setForm(prev => ({ ...prev, column_id: colId, column_key: col?.key || '' }))
  }

  // Checklist operations
  function addNote() {
    if (!newNote.trim()) return
    setChecklist(prev => [...prev, { id: 'n' + Date.now(), text: newNote.trim(), done: false }])
    setNewNote('')
    noteInputRef.current?.focus()
  }

  function toggleNote(id) {
    setChecklist(prev => prev.map(n => n.id === id ? { ...n, done: !n.done } : n))
  }

  function deleteNote(id) {
    setChecklist(prev => prev.filter(n => n.id !== id))
  }

  const doneCount = checklist.filter(n => n.done).length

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
      checklist: checklist,
      notes: checklist.map(n => `${n.done ? '[x]' : '[ ]'} ${n.text}`).join('\n'),
    }

    if (!columnId) {
      setSaving(false)
      alert('Please select a column (kanban columns missing for this project).')
      return
    }

    try {
      if (card.id) {
        const { error } = await supabase.from('kanban_cards').update(payload).eq('id', card.id)
        if (error) throw error
      } else {
        payload.project_id = projectId
        payload.position = 999
        const { error } = await supabase.from('kanban_cards').insert(payload)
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
      <div className="fixed inset-0 bg-black/20 z-40" onClick={onClose} />

      <div className="fixed top-0 right-0 h-full w-[380px] bg-white border-l border-g100 shadow-2xl z-50 flex flex-col" style={{ animation: 'slideIn 0.2s ease-out' }}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-g100">
          <h2 className="text-base font-semibold text-p900">{card?.id ? 'Edit Card' : 'New Card'}</h2>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg text-g400 hover:bg-g50 hover:text-p900 transition cursor-pointer">
            <X size={18} />
          </button>
        </div>

        {/* Form */}
        <div className="flex-1 overflow-auto px-6 py-5 flex flex-col gap-4">
          {/* Title */}
          <div>
            <label className={labelCls}>Title</label>
            <input className={inputCls} placeholder="Card title..." value={form.title} onChange={e => update('title', e.target.value)} autoFocus />
          </div>

          {/* Tag */}
          <div>
            <label className={labelCls}>Tag</label>
            <div className="flex flex-wrap gap-1.5">
              {TAGS.map(tag => (
                <button key={tag} onClick={() => update('tag', tag)}
                  className={`px-3 py-1 rounded-full text-xs font-medium capitalize cursor-pointer transition border-[1.5px] ${form.tag === tag ? `${TAG_STYLES[tag]} border-current` : 'bg-white text-g600 border-g200 hover:border-p300'}`}>
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* Assignee */}
          <div>
            <label className={labelCls}>Assignee</label>
            <select className={inputCls + ' cursor-pointer'} value={form.assignee} onChange={e => update('assignee', e.target.value)}>
              <option value="">Unassigned</option>
              {team.map(t => (
                <option key={t.id || t.initials} value={t.initials}>{t.name} ({t.initials})</option>
              ))}
            </select>
          </div>

          {/* Column */}
          <div>
            <label className={labelCls}>Column</label>
            <select className={inputCls + ' cursor-pointer'} value={form.column_id} onChange={e => handleColumnChange(e.target.value)}>
              <option value="">Select column...</option>
              {columns.map(col => <option key={col.id} value={col.id}>{col.label || col.name}</option>)}
            </select>
          </div>

          {/* Due date */}
          <div>
            <label className={labelCls}>Due Date</label>
            <input type="date" className={inputCls + ' cursor-pointer'} value={form.due_date} onChange={e => update('due_date', e.target.value)} />
          </div>

          {/* Checklist */}
          <div>
            <label className={labelCls}>
              Notes / Checklist
              {checklist.length > 0 && (
                <span className="ml-2 text-p500 font-medium normal-case">{doneCount}/{checklist.length} done</span>
              )}
            </label>

            {/* Progress bar */}
            {checklist.length > 0 && (
              <div className="bg-g100 rounded-full h-1.5 mb-3 overflow-hidden">
                <div className="bg-p600 h-full rounded-full transition-all" style={{ width: `${checklist.length > 0 ? (doneCount / checklist.length) * 100 : 0}%` }} />
              </div>
            )}

            {/* Checklist items */}
            <div className="flex flex-col gap-0.5 mb-2">
              {checklist.map(note => (
                <div key={note.id} className="flex items-center gap-2 group py-1.5 px-2 rounded-lg hover:bg-g50 transition">
                  <button onClick={() => toggleNote(note.id)} className="shrink-0 cursor-pointer text-p600">
                    {note.done
                      ? <CheckSquare size={16} className="text-p600" />
                      : <Square size={16} className="text-g200" />
                    }
                  </button>
                  <span className={`text-sm flex-1 ${note.done ? 'line-through text-g400' : 'text-p900'}`}>
                    {note.text}
                  </span>
                  <button onClick={() => deleteNote(note.id)} className="shrink-0 opacity-0 group-hover:opacity-100 transition cursor-pointer text-g400 hover:text-red-600">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            {/* Add note input */}
            <div className="flex gap-2">
              <input
                ref={noteInputRef}
                value={newNote}
                onChange={e => setNewNote(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') addNote() }}
                placeholder="Add a note..."
                className="flex-1 px-3 py-2 border-[1.5px] border-g200 rounded-lg text-sm outline-none focus:border-p400 text-p900 placeholder:text-g400"
              />
              <button onClick={addNote} disabled={!newNote.trim()} className="px-3 py-2 bg-p600 text-white rounded-lg text-sm cursor-pointer hover:bg-p700 transition disabled:opacity-50 shrink-0">
                <Plus size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-g100 flex gap-3">
          <button onClick={handleSave} disabled={saving || !form.title.trim()} className="flex-1 px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer disabled:opacity-50">
            {saving ? 'Saving...' : 'Save'}
          </button>
          <button onClick={onClose} className="px-5 py-2.5 border-[1.5px] border-g200 rounded-xl text-sm font-medium text-g600 hover:border-p300 hover:text-p600 transition cursor-pointer">
            Cancel
          </button>
        </div>
      </div>

      <style>{`
        @keyframes slideIn {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
      `}</style>
    </>
  )
}
