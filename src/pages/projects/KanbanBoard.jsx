import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import { CheckSquare, Square, Trash2 } from 'lucide-react'

const COLUMN_DEFS = [
  { key: 'backlog', label: 'Backlog', color: '#9B97B0' },
  { key: 'in_progress', label: 'In Progress', color: '#2563EB' },
  { key: 'in_review', label: 'In Review', color: '#D97706' },
  { key: 'done', label: 'Done', color: '#16A34A' },
]

const TAG_STYLES = {
  feature: 'bg-p100 text-p700',
  bug: 'bg-rose-50 text-rose-700',
  design: 'bg-fuchsia-50 text-fuchsia-700',
  ops: 'bg-green-50 text-green-700',
  research: 'bg-amber-50 text-amber-800',
  legal: 'bg-orange-50 text-orange-700',
}


export default function KanbanBoard({ projectId, refreshKey, onCardClick }) {
  const [columns, setColumns] = useState([])
  const [cards, setCards] = useState([])
  const [dragCardId, setDragCardId] = useState(null)
  const [dragOverCol, setDragOverCol] = useState(null)
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [loading, setLoading] = useState(false)

  const loadBoard = useCallback(async () => {
    setLoading(true)
    try {
      const { data: colData, error: colErr } = await supabase.from('kanban_columns').select('*').eq('project_id', projectId).order('position')
      if (colErr) throw colErr
      setColumns(colData || [])
      if (colData && colData.length > 0) {
        const { data: cardData } = await supabase.from('kanban_cards').select('*').in('column_id', colData.map(c => c.id)).order('position')
        setCards(cardData || [])
      } else {
        setCards([])
      }
    } catch (err) {
      console.error('loadBoard failed', err)
      setColumns([]); setCards([])
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => { loadBoard() }, [loadBoard])
  useEffect(() => { if (refreshKey > 0) loadBoard() }, [refreshKey])

  async function moveCard(cardId, newColumnId) {
    setCards(prev => prev.map(c => c.id === cardId ? { ...c, column_id: newColumnId } : c))
    try { await supabase.from('kanban_cards').update({ column_id: newColumnId }).eq('id', cardId) } catch { loadBoard() }
  }

  function deleteCard(cardId) {
    setCards(prev => prev.filter(c => c.id !== cardId))
    supabase.from('kanban_cards').delete().eq('id', cardId).then(() => {})
    setDeleteConfirm(null)
  }

  function handleDragStart(e, cardId) { setDragCardId(cardId); e.dataTransfer.effectAllowed = 'move' }
  function handleDragOver(e, colId) { e.preventDefault(); setDragOverCol(colId) }
  function handleDragLeave() { setDragOverCol(null) }
  function handleDrop(e, colId) {
    e.preventDefault(); setDragOverCol(null)
    if (dragCardId) { const card = cards.find(c => c.id === dragCardId); if (card && card.column_id !== colId) moveCard(dragCardId, colId) }
    setDragCardId(null)
  }
  function handleDragEnd() { setDragCardId(null); setDragOverCol(null) }

  function formatDate(d) { if (!d) return ''; return new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) }
  function isOverdue(d) { if (!d) return false; return new Date(d + 'T23:59:59') < new Date() }

  // Progress bar: done column cards / total cards
  const doneCol = columns.find(c => c.key === 'done')
  const totalCards = cards.length
  const doneCards = doneCol ? cards.filter(c => c.column_id === doneCol.id).length : 0
  const pct = totalCards > 0 ? Math.round((doneCards / totalCards) * 100) : 0

  return (
    <div>
      {/* Progress bar */}
      {totalCards > 0 && (
        <div className="mb-5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-g600">Progress</span>
            <span className="text-xs font-semibold text-p600">{doneCards}/{totalCards} completed ({pct}%)</span>
          </div>
          <div className="bg-g100 rounded-full h-2.5 overflow-hidden">
            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: pct === 100 ? '#16A34A' : '#6B2FCC' }} />
          </div>
        </div>
      )}

      {!loading && columns.length === 0 && (
        <div className="mb-5 px-4 py-6 bg-white border-[1.5px] border-dashed border-g200 rounded-2xl text-sm text-g400 text-center">
          This project has no kanban columns yet. Columns are seeded automatically for new projects — the DB migration must have been skipped.
        </div>
      )}

      <div className="grid grid-cols-4 gap-4">
        {columns.map(col => {
          const colCards = cards.filter(c => c.column_id === col.id)
          const colDef = COLUMN_DEFS.find(d => d.key === col.key) || {}
          const color = col.color || colDef.color || '#9B97B0'

          return (
            <div key={col.id}
              className={`rounded-2xl p-3 min-h-[300px] transition ${dragOverCol === col.id ? 'bg-p100 ring-2 ring-p400' : 'bg-g50'}`}
              onDragOver={e => handleDragOver(e, col.id)} onDragLeave={handleDragLeave} onDrop={e => handleDrop(e, col.id)}>

              <div className="flex items-center gap-2 px-2 py-2 mb-2">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                <span className="text-sm font-semibold text-p900">{col.label || col.name}</span>
                <span className="ml-auto text-xs font-medium text-g400 bg-white border border-g100 rounded-full px-2 py-0.5">{colCards.length}</span>
              </div>

              <div className="flex flex-col gap-2.5">
                {colCards.map(card => {
                  const tagCls = TAG_STYLES[card.tag] || TAG_STYLES.feature
                  const cl = Array.isArray(card.checklist) ? card.checklist : []
                  const clDone = cl.filter(n => n.done).length

                  return (
                    <div key={card.id} draggable onDragStart={e => handleDragStart(e, card.id)} onDragEnd={handleDragEnd}
                      className={`bg-white border-[1.5px] border-g100 rounded-xl p-3.5 cursor-pointer hover:border-p300 hover:shadow-lg hover:shadow-p600/10 transition group relative ${dragCardId === card.id ? 'opacity-40 scale-95' : ''}`}>

                      {/* Delete button */}
                      <button onClick={(e) => { e.stopPropagation(); setDeleteConfirm(card) }}
                        className="absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-100 transition text-g400 hover:text-red-600 cursor-pointer p-1 rounded hover:bg-red-50">
                        <Trash2 size={13} />
                      </button>

                      <div onClick={() => onCardClick?.({ ...card })}>
                        <span className={`inline-block text-[11px] px-2 py-0.5 rounded-full font-medium capitalize mb-2 ${tagCls}`}>{card.tag}</span>
                        <div className="text-sm font-medium text-p900 leading-snug mb-2 pr-6">{card.title}</div>

                        {cl.length > 0 && (
                          <div className="mb-2.5">
                            {cl.slice(0, 3).map(n => (
                              <div key={n.id} className="flex items-center gap-1.5 text-xs mb-0.5">
                                {n.done ? <CheckSquare size={12} className="text-p600 shrink-0" /> : <Square size={12} className="text-g200 shrink-0" />}
                                <span className={n.done ? 'line-through text-g400' : 'text-g600'}>{n.text}</span>
                              </div>
                            ))}
                            {cl.length > 3 && <div className="text-[10px] text-g400 ml-4">+{cl.length - 3} more</div>}
                            <div className="text-[10px] text-g400 mt-1">{clDone}/{cl.length} done</div>
                          </div>
                        )}

                        <div className="flex items-center justify-between">
                          <div className="w-7 h-7 rounded-full bg-p600 text-white flex items-center justify-center text-[10px] font-semibold">{card.assignee || '??'}</div>
                          {card.due_date && <span className={`text-xs font-medium ${isOverdue(card.due_date) ? 'text-rose-600' : 'text-g400'}`}>{formatDate(card.due_date)}</span>}
                        </div>
                      </div>
                    </div>
                  )
                })}
                {colCards.length === 0 && <div className="text-center py-8 text-xs text-g400 opacity-60">No cards</div>}
              </div>
            </div>
          )
        })}
      </div>

      {/* Delete card confirmation */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-p900/40 z-50 flex items-center justify-center" onClick={() => setDeleteConfirm(null)}>
          <div className="bg-white rounded-2xl p-7 w-[380px] shadow-2xl text-center" onClick={e => e.stopPropagation()}>
            <div className="w-13 h-13 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4"><Trash2 size={22} className="text-red-600" /></div>
            <h3 className="text-lg font-semibold text-p900 mb-2">Delete card?</h3>
            <p className="text-sm text-g600 mb-6">"{deleteConfirm.title}" will be permanently removed.</p>
            <div className="flex gap-2.5 justify-center">
              <button onClick={() => setDeleteConfirm(null)} className="px-5 py-2.5 border-[1.5px] border-g200 bg-white rounded-lg text-sm text-g600 cursor-pointer min-w-[100px]">Cancel</button>
              <button onClick={() => deleteCard(deleteConfirm.id)} className="px-5 py-2.5 bg-red-600 text-white rounded-lg text-sm font-medium cursor-pointer min-w-[100px]">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
