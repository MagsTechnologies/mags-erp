import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import KanbanBoard from './projects/KanbanBoard'
import CardPanel from '../components/projects/CardPanel'

const DEMO_PROJECTS = [
  { id: 'demo-1', name: 'MAGS', color: '#7B35D4' },
  { id: 'demo-2', name: 'ZLEND', color: '#2563EB' },
  { id: 'demo-3', name: 'BCG', color: '#16A34A' },
]

export default function ProjectsPage() {
  const [projects, setProjects] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [editCard, setEditCard] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    loadProjects()
  }, [])

  async function loadProjects() {
    try {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .order('name')
      if (error) throw error
      if (data && data.length > 0) {
        setProjects(data)
        setActiveId(data[0].id)
      } else {
        setProjects(DEMO_PROJECTS)
        setActiveId(DEMO_PROJECTS[0].id)
      }
    } catch {
      setProjects(DEMO_PROJECTS)
      setActiveId(DEMO_PROJECTS[0].id)
    }
  }

  function handleAddCard() {
    setEditCard({
      id: null,
      title: '',
      tag: 'feature',
      assignee: '',
      column_id: null,
      due_date: '',
      notes: '',
      project_id: activeId,
    })
  }

  function handleCardSaved() {
    setEditCard(null)
    setRefreshKey(k => k + 1)
  }

  const activeProject = projects.find(p => p.id === activeId)

  return (
    <>
      {/* Sidebar */}
      <aside className="w-[220px] bg-white border-r border-g100 p-6 flex flex-col gap-0.5 min-h-[calc(100vh-64px)] shrink-0">
        <div className="text-xs font-semibold text-g400 uppercase tracking-widest px-3 pb-1.5 pt-3.5">
          Projects
        </div>
        {projects.map(project => (
          <button
            key={project.id}
            onClick={() => setActiveId(project.id)}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition cursor-pointer w-full text-left ${
              activeId === project.id
                ? 'bg-p100 text-p700 font-medium'
                : 'text-g600 hover:bg-g50 hover:text-p900'
            }`}
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: project.color || '#7B35D4' }}
            />
            {project.name}
          </button>
        ))}
      </aside>

      {/* Main content */}
      <main className="flex-1 p-10 overflow-auto relative">
        <div className="flex justify-between items-start mb-8">
          <div>
            <h1 className="text-2xl font-semibold text-p900 tracking-tight">
              {activeProject?.name || 'Projects'}
            </h1>
            <p className="text-sm text-g600 mt-1">Kanban Board</p>
          </div>
          <button
            onClick={handleAddCard}
            className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer"
          >
            + Add Card
          </button>
        </div>

        {activeId && (
          <KanbanBoard
            projectId={activeId}
            refreshKey={refreshKey}
            onCardClick={card => setEditCard(card)}
          />
        )}

        {editCard && (
          <CardPanel
            card={editCard}
            projectId={activeId}
            onClose={() => setEditCard(null)}
            onSaved={handleCardSaved}
          />
        )}
      </main>
    </>
  )
}
