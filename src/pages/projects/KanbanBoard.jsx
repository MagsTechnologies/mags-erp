import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../../lib/supabase'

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

const DEMO_COLUMNS = [
  { id: 'col-backlog', key: 'backlog', label: 'Backlog', color: '#9B97B0', position: 0 },
  { id: 'col-in_progress', key: 'in_progress', label: 'In Progress', color: '#2563EB', position: 1 },
  { id: 'col-in_review', key: 'in_review', label: 'In Review', color: '#D97706', position: 2 },
  { id: 'col-done', key: 'done', label: 'Done', color: '#16A34A', position: 3 },
]

const DEMO_CARDS = [
  { id: 'd1', title: 'Set up CI/CD pipeline', tag: 'ops', assignee: 'HR', due_date: '2026-04-20', column_id: 'col-backlog', position: 0 },
  { id: 'd2', title: 'Design landing page mockup', tag: 'design', assignee: 'AS', due_date: '2026-04-22', column_id: 'col-backlog', position: 1 },
  { id: 'd3', title: 'Research payment gateways', tag: 'research', assignee: 'MK', due_date: '2026-04-25', column_id: 'col-backlog', position: 2 },
  { id: 'd4', title: 'Build auth module', tag: 'feature', assignee: 'HR', due_date: '2026-04-18', column_id: 'col-in_progress', position: 0 },
  { id: 'd5', title: 'Fix login redirect loop', tag: 'bug', assignee: 'AS', due_date: '2026-04-17', column_id: 'col-in_progress', position: 1 },
  { id: 'd6', title: 'Review NDA template', tag: 'legal', assignee: 'MK', due_date: '2026-04-30', column_id: 'col-in_review', position: 0 },
  { id: 'd7', title: 'API rate limiting middleware', tag: 'feature', assignee: 'HR', due_date: '2026-04-15', column_id: 'col-in_review', position: 1 },
  { id: 'd8', title: 'Employee onboarding flow', tag: 'feature', assignee: 'AS', due_date: '2026-04-10', column_id: 'col-done', position: 0 },
]

export default function KanbanBoard({ projectId, refreshKey, onCardClick }) {
  const [columns, setColumns] = useState([])
  const [cards, setCards] = useState([])
  const [dragCardId, setDragCardId] = useState(null)
  const [dragOverCol, setDragOverCol] = useState(null)
  const [isDemo, setIsDemo] = useState(false)

  const loadBoard = useCallback(async () => {
    try {
      // Load columns for this project
      const { data: colData, error: colErr } = await supabase
        .from('kanban_columns')
        .select('*')
        .eq('project_id', projectId)
        .order('position')
      if (colErr) throw colErr

      if (colData && colData.length > 0) {
        setColumns(colData)
        setIsDemo(false)

        // Load cards for these columns
        const colIds = colData.map(c => c.id)
        const { data: cardData, error: cardErr } = await supabase
          .from('kanban_cards')
          .select('*')
          .in('column_id', colIds)
          .order('position')
        if (cardErr) throw cardErr
        setCards(cardData || [])
      } else {
        // Fallback to demo data
        setColumns(DEMO_COLUMNS)
        setCards(DEMO_CARDS)
        setIsDemo(true)
      }
    } catch {
      setColumns(DEMO_COLUMNS)
      setCards(DEMO_CARDS)
      setIsDemo(true)
    }
  }, [projectId])

  useEffect(() => {
    loadBoard()
  }, [loadBoard, refreshKey])

  async function moveCard(cardId, newColumnId) {
    // Optimistic update
    setCards(prev => prev.map(c => c.id === cardId ? { ...c, column_id: newColumnId } : c))

    if (!isDemo) {
      try {
        const { error } = await supabase
          .from('kanban_cards')
          .update({ column_id: newColumnId })
          .eq('id', cardId)
        if (error) throw error
      } catch {
        // Revert on failure
        loadBoard()
      }
    }
  }

  function handleDragStart(e, cardId) {
    setDragCardId(cardId)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', cardId)
  }

  function handleDragOver(e, colId) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDragOverCol(colId)
  }

  function handleDragLeave() {
    setDragOverCol(null)
  }

  function handleDrop(e, colId) {
    e.preventDefault()
    setDragOverCol(null)
    if (dragCardId) {
      const card = cards.find(c => c.id === dragCardId)
      if (card && card.column_id !== colId) {
        moveCard(dragCardId, colId)
      }
    }
    setDragCardId(null)
  }

  function handleDragEnd() {
    setDragCardId(null)
    setDragOverCol(null)
  }

  function formatDate(dateStr) {
    if (!dateStr) return ''
    const d = new Date(dateStr + 'T00:00:00')
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  }

  function isOverdue(dateStr) {
    if (!dateStr) return false
    return new Date(dateStr + 'T23:59:59') < new Date()
  }

  return (
    <div>
      {isDemo && (
        <div className="mb-4 px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-800">
          Showing demo data. Connect Supabase and create <code className="bg-amber-100 px-1 rounded text-xs">kanban_columns</code> / <code className="bg-amber-100 px-1 rounded text-xs">kanban_cards</code> tables to use live data.
        </div>
      )}

      <div className="grid grid-cols-4 gap-4">
        {columns.map(col => {
          const colCards = cards.filter(c => c.column_id === col.id)
          const colDef = COLUMN_DEFS.find(d => d.key === col.key) || {}
          const color = col.color || colDef.color || '#9B97B0'
          const isDragTarget = dragOverCol === col.id

          return (
            <div
              key={col.id}
              className={`rounded-2xl p-3 min-h-[300px] transition ${
                isDragTarget
                  ? 'bg-p100 ring-2 ring-p400'
                  : 'bg-g50'
              }`}
              onDragOver={e => handleDragOver(e, col.id)}
              onDragLeave={handleDragLeave}
              onDrop={e => handleDrop(e, col.id)}
            >
              {/* Column header */}
              <div className="flex items-center gap-2 px-2 py-2 mb-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: color }}
                />
                <span className="text-sm font-semibold text-p900">
                  {col.label}
                </span>
                <span className="ml-auto text-xs font-medium text-g400 bg-white border border-g100 rounded-full px-2 py-0.5">
                  {colCards.length}
                </span>
              </div>

              {/* Cards */}
              <div className="flex flex-col gap-2.5">
                {colCards.map(card => {
                  const tagCls = TAG_STYLES[card.tag] || TAG_STYLES.feature
                  const isDragging = dragCardId === card.id
                  const initials = card.assignee || '??'

                  return (
                    <div
                      key={card.id}
                      draggable
                      onDragStart={e => handleDragStart(e, card.id)}
                      onDragEnd={handleDragEnd}
                      onClick={() => onCardClick?.({ ...card })}
                      className={`bg-white border-[1.5px] border-g100 rounded-xl p-3.5 cursor-pointer hover:border-p300 hover:shadow-lg hover:shadow-p600/10 transition group relative ${
                        isDragging ? 'opacity-40 scale-95' : ''
                      }`}
                    >
                      {/* Tag */}
                      <span className={`inline-block text-[11px] px-2 py-0.5 rounded-full font-medium capitalize mb-2 ${tagCls}`}>
                        {card.tag}
                      </span>

                      {/* Title */}
                      <div className="text-sm font-medium text-p900 leading-snug mb-3">
                        {card.title}
                      </div>

                      {/* Footer: assignee + due date */}
                      <div className="flex items-center justify-between">
                        <div className="w-7 h-7 rounded-full bg-p600 text-white flex items-center justify-center text-[10px] font-semibold">
                          {initials}
                        </div>
                        {card.due_date && (
                          <span className={`text-xs font-medium ${
                            isOverdue(card.due_date) ? 'text-rose-600' : 'text-g400'
                          }`}>
                            {formatDate(card.due_date)}
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
