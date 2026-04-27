import { useEffect, useState, useRef } from 'react'
import { supabase } from '../lib/supabase'
import KanbanBoard from './projects/KanbanBoard'
import CardPanel from '../components/projects/CardPanel'
import { Plus, Trash2, ChevronRight, FolderPlus, X, Pencil, GripVertical, Check, Palette, FolderOpen } from 'lucide-react'

const PROJECT_COLORS = ['#7B35D4', '#2563EB', '#16A34A', '#DC2626', '#D97706', '#0891B2', '#9333EA', '#374151', '#BE185D', '#059669']

export default function ProjectsPage() {
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [saveError, setSaveError] = useState(null)
  const [activeId, setActiveId] = useState(null)
  const [editCard, setEditCard] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [expandedProjects, setExpandedProjects] = useState({})
  const [showAddSub, setShowAddSub] = useState(null)
  const [newSubName, setNewSubName] = useState('')
  const [showNewProject, setShowNewProject] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null)
  const [renaming, setRenaming] = useState(null)
  const [colorPicker, setColorPicker] = useState(null)
  const [dragSub, setDragSub] = useState(null)
  const [dragOverParent, setDragOverParent] = useState(null)
  const renameRef = useRef(null)

  useEffect(() => { loadProjects() }, [])

  async function loadProjects() {
    setLoading(true)
    setLoadError(null)
    try {
      const { data, error } = await supabase.from('projects').select('*').order('name')
      if (error) throw error
      const rows = data || []
      const parents = rows.filter(p => !p.parent_id)
      const subs = rows.filter(p => p.parent_id)
      const hydrated = parents.map(p => ({ ...p, subs: subs.filter(s => s.parent_id === p.id) }))
      setProjects(hydrated)
      if (!activeId && hydrated[0]) setActiveId(hydrated[0].id)
    } catch (err) {
      console.error('loadProjects failed', err)
      setProjects([])
      setLoadError(err.message || 'Failed to load projects')
    } finally {
      setLoading(false)
    }
  }

  function slugCode(name) {
    return (name || 'PRJ')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 8) || 'PRJ'
  }

  async function seedKanbanColumns(projectId) {
    const defaults = [
      { name: 'Backlog', position: 0, color: '#94a3b8' },
      { name: 'In Progress', position: 1, color: '#3b82f6' },
      { name: 'Review', position: 2, color: '#f59e0b' },
      { name: 'Done', position: 3, color: '#10b981' },
    ]
    try {
      await supabase.from('kanban_columns').insert(defaults.map(d => ({ ...d, project_id: projectId })))
    } catch {}
  }

  async function createProject() {
    const name = newProjectName.trim()
    if (!name) return
    setSaveError(null)
    const color = PROJECT_COLORS[projects.length % PROJECT_COLORS.length]
    const code = `${slugCode(name)}-${Date.now().toString(36).slice(-4).toUpperCase()}`
    const { data, error } = await supabase
      .from('projects')
      .insert({ name, code, color, status: 'active' })
      .select()
      .single()
    if (error) {
      console.error('createProject failed', error)
      setSaveError(error.message || 'Failed to create project')
      return
    }
    if (data) {
      await seedKanbanColumns(data.id)
      setActiveId(data.id)
    }
    setNewProjectName('')
    setShowNewProject(false)
    loadProjects()
  }

  function toggleExpand(id) { setExpandedProjects(prev => ({ ...prev, [id]: !prev[id] })) }

  function handleAddCard() {
    setEditCard({ id: null, title: '', tag: 'feature', assignee: '', column_id: null, due_date: '', notes: '', checklist: [], project_id: activeId })
  }
  function handleCardSaved(savedCard) {
    setEditCard(null)
    if (savedCard) {
      // Card was saved in demo mode - pass it to the board via a custom event
      window.dispatchEvent(new CustomEvent('mags-card-saved', { detail: savedCard }))
    }
    setRefreshKey(k => k + 1)
  }

  // --- Add sub-project ---
  function addSubProject(parentId) {
    if (!newSubName.trim()) return
    const newSub = { id: 'sub-' + Date.now(), name: newSubName.trim(), parentId, color: projects.find(p => p.id === parentId)?.color || '#7B35D4' }
    supabase.from('projects').insert({ name: newSub.name, parent_id: parentId, color: newSub.color, status: 'active' }).then(({ error }) => { if (!error) loadProjects() })
    setProjects(prev => prev.map(p => p.id === parentId ? { ...p, subs: [...(p.subs || []), newSub] } : p))
    setExpandedProjects(prev => ({ ...prev, [parentId]: true }))
    setNewSubName(''); setShowAddSub(null); setActiveId(newSub.id)
  }

  // --- Delete sub-project ---
  function deleteSubProject(subId, parentId) {
    supabase.from('projects').delete().eq('id', subId).then(() => {})
    setProjects(prev => prev.map(p => p.id === parentId ? { ...p, subs: (p.subs || []).filter(s => s.id !== subId) } : p))
    if (activeId === subId) setActiveId(parentId)
    setShowDeleteConfirm(null)
  }

  // --- Rename ---
  function startRename(id, currentName, parentId) {
    setRenaming({ id, parentId, value: currentName })
    setTimeout(() => renameRef.current?.focus(), 50)
  }
  function commitRename() {
    if (!renaming || !renaming.value.trim()) { setRenaming(null); return }
    const name = renaming.value.trim()
    if (renaming.parentId) {
      // Sub-project rename
      setProjects(prev => prev.map(p => p.id === renaming.parentId
        ? { ...p, subs: (p.subs || []).map(s => s.id === renaming.id ? { ...s, name } : s) } : p))
    } else {
      // Parent project rename
      setProjects(prev => prev.map(p => p.id === renaming.id ? { ...p, name } : p))
    }
    supabase.from('projects').update({ name }).eq('id', renaming.id).then(() => {})
    setRenaming(null)
  }

  // --- Recolor ---
  function setProjectColor(id, color, parentId) {
    if (parentId) {
      setProjects(prev => prev.map(p => p.id === parentId
        ? { ...p, subs: (p.subs || []).map(s => s.id === id ? { ...s, color } : s) } : p))
    } else {
      setProjects(prev => prev.map(p => p.id === id ? { ...p, color } : p))
    }
    supabase.from('projects').update({ color }).eq('id', id).then(() => {})
    setColorPicker(null)
  }

  // --- Drag & drop sub-projects ---
  function onSubDragStart(e, subId, fromParentId) {
    setDragSub({ subId, fromParentId })
    e.dataTransfer.effectAllowed = 'move'
  }
  function onParentDragOver(e, parentId) {
    e.preventDefault()
    if (dragSub && dragSub.fromParentId !== parentId) setDragOverParent(parentId)
  }
  function onParentDragLeave() { setDragOverParent(null) }
  function onParentDrop(e, toParentId) {
    e.preventDefault(); setDragOverParent(null)
    if (!dragSub || dragSub.fromParentId === toParentId) { setDragSub(null); return }
    const { subId, fromParentId } = dragSub
    // Move sub from one parent to another
    let movedSub = null
    setProjects(prev => {
      const updated = prev.map(p => {
        if (p.id === fromParentId) {
          movedSub = (p.subs || []).find(s => s.id === subId)
          return { ...p, subs: (p.subs || []).filter(s => s.id !== subId) }
        }
        return p
      })
      return updated.map(p => {
        if (p.id === toParentId && movedSub) return { ...p, subs: [...(p.subs || []), { ...movedSub, parentId: toParentId }] }
        return p
      })
    })
    setExpandedProjects(prev => ({ ...prev, [toParentId]: true }))
    supabase.from('projects').update({ parent_id: toParentId }).eq('id', subId).then(() => {})
    setDragSub(null)
  }
  function onSubDragEnd() { setDragSub(null); setDragOverParent(null) }

  // Active name
  const getActiveName = () => {
    for (const p of projects) {
      if (p.id === activeId) return { name: p.name, sub: null, color: p.color }
      const sub = (p.subs || []).find(s => s.id === activeId)
      if (sub) return { name: p.name, sub: sub.name, color: p.color }
    }
    return { name: 'Projects', sub: null, color: '#7B35D4' }
  }
  const active = getActiveName()

  return (
    <>
      {/* Sidebar */}
      <aside className="w-[240px] bg-white border-r border-g100 p-5 flex flex-col gap-0.5 min-h-[calc(100vh-64px)] shrink-0 overflow-y-auto">
        <div className="flex items-center justify-between px-3 pb-1.5 pt-3.5">
          <div className="text-xs font-semibold text-g400 uppercase tracking-widest">Projects</div>
          <button onClick={() => { setShowNewProject(true); setNewProjectName('') }} title="New project" className="text-g400 hover:text-p600 cursor-pointer"><Plus size={14} /></button>
        </div>
        {showNewProject && (
          <div className="px-2 pb-2">
            <div className="flex gap-1.5">
              <input autoFocus value={newProjectName} onChange={e => setNewProjectName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') createProject(); if (e.key === 'Escape') setShowNewProject(false) }}
                placeholder="Project name..." className="flex-1 px-2.5 py-1.5 border-[1.5px] border-g200 rounded-lg text-xs outline-none focus:border-p400 text-p900 min-w-0" />
              <button onClick={createProject} className="px-2 py-1.5 bg-p600 text-white rounded-lg text-xs cursor-pointer"><Check size={12} /></button>
              <button onClick={() => setShowNewProject(false)} className="text-g400 cursor-pointer"><X size={12} /></button>
            </div>
            {saveError && <div className="mt-2 px-2 py-1.5 bg-red-50 border border-red-200 rounded text-[11px] text-red-700 leading-snug">{saveError}</div>}
          </div>
        )}
        {!loading && projects.length === 0 && !showNewProject && (
          <div className="px-3 py-4 text-center">
            <FolderOpen size={28} className="text-g200 mx-auto mb-2" />
            <div className="text-xs text-g400 mb-2">No projects yet</div>
            <button onClick={() => { setShowNewProject(true); setNewProjectName('') }} className="text-xs text-p600 font-medium hover:underline cursor-pointer">+ New project</button>
          </div>
        )}
        {projects.map(project => {
          const hasSubs = (project.subs || []).length > 0
          const isExpanded = expandedProjects[project.id] || (project.subs || []).some(s => s.id === activeId)
          const isActive = activeId === project.id
          const isDragTarget = dragOverParent === project.id

          return (
            <div key={project.id}
              onDragOver={e => onParentDragOver(e, project.id)}
              onDragLeave={onParentDragLeave}
              onDrop={e => onParentDrop(e, project.id)}
              className={`rounded-lg transition ${isDragTarget ? 'bg-p50 ring-1 ring-p300' : ''}`}
            >
              {/* Project row */}
              <div className="flex items-center gap-0.5 group">
                {renaming && renaming.id === project.id && !renaming.parentId ? (
                  <div className="flex items-center gap-1 flex-1 px-2 py-1.5">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: project.color }} />
                    <input ref={renameRef} value={renaming.value} onChange={e => setRenaming(prev => ({ ...prev, value: e.target.value }))}
                      onKeyDown={e => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setRenaming(null) }}
                      onBlur={commitRename}
                      className="flex-1 text-sm border-b border-p400 outline-none bg-transparent text-p900 font-medium min-w-0" />
                    <button onClick={commitRename} className="text-p600 cursor-pointer"><Check size={14} /></button>
                  </div>
                ) : (
                  <>
                    <button onClick={() => { setActiveId(project.id); if (hasSubs) toggleExpand(project.id) }}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition cursor-pointer flex-1 text-left ${isActive ? 'bg-p100 text-p700 font-medium' : 'text-g600 hover:bg-g50 hover:text-p900'}`}>
                      {hasSubs && <ChevronRight size={12} className={`shrink-0 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />}
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: project.color || '#7B35D4' }} />
                      <span className="truncate">{project.name}</span>
                    </button>
                    <div className="flex opacity-0 group-hover:opacity-100 transition shrink-0">
                      <button onClick={() => setColorPicker({ id: project.id })} title="Change color" className="text-g400 hover:text-p600 rounded p-1 cursor-pointer"><Palette size={12} /></button>
                      <button onClick={() => startRename(project.id, project.name)} title="Rename" className="text-g400 hover:text-p600 rounded p-1 cursor-pointer"><Pencil size={12} /></button>
                      <button onClick={() => { setShowAddSub(project.id); setNewSubName('') }} title="Add sub" className="text-g400 hover:text-p600 rounded p-1 cursor-pointer"><Plus size={12} /></button>
                    </div>
                  </>
                )}
              </div>

              {/* Color picker */}
              {colorPicker && colorPicker.id === project.id && !colorPicker.parentId && (
                <div className="flex gap-1.5 px-3 py-2 flex-wrap">
                  {PROJECT_COLORS.map(c => (
                    <button key={c} onClick={() => setProjectColor(project.id, c)}
                      className={`w-5 h-5 rounded-full cursor-pointer border-2 transition ${project.color === c ? 'border-p900 scale-110' : 'border-transparent hover:scale-110'}`}
                      style={{ backgroundColor: c }} />
                  ))}
                  <button onClick={() => setColorPicker(null)} className="text-g400 text-xs cursor-pointer ml-1"><X size={12} /></button>
                </div>
              )}

              {/* Add sub input */}
              {showAddSub === project.id && (
                <div className="ml-6 mt-1 mb-1 flex gap-1.5">
                  <input autoFocus value={newSubName} onChange={e => setNewSubName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') addSubProject(project.id); if (e.key === 'Escape') setShowAddSub(null) }}
                    placeholder="Sub-project name..." className="flex-1 px-2.5 py-1.5 border-[1.5px] border-g200 rounded-lg text-xs outline-none focus:border-p400 text-p900 min-w-0" />
                  <button onClick={() => addSubProject(project.id)} className="px-2 py-1.5 bg-p600 text-white rounded-lg text-xs cursor-pointer"><Plus size={12} /></button>
                  <button onClick={() => setShowAddSub(null)} className="text-g400 cursor-pointer"><X size={12} /></button>
                </div>
              )}

              {/* Sub-projects */}
              {isExpanded && (project.subs || []).map(sub => (
                <div key={sub.id}
                  draggable
                  onDragStart={e => onSubDragStart(e, sub.id, project.id)}
                  onDragEnd={onSubDragEnd}
                  className="flex items-center group ml-2"
                >
                  {renaming && renaming.id === sub.id ? (
                    <div className="flex items-center gap-1 flex-1 pl-5 pr-2 py-1">
                      <input ref={renameRef} value={renaming.value} onChange={e => setRenaming(prev => ({ ...prev, value: e.target.value }))}
                        onKeyDown={e => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setRenaming(null) }}
                        onBlur={commitRename}
                        className="flex-1 text-sm border-b border-p400 outline-none bg-transparent text-p900 min-w-0" />
                      <button onClick={commitRename} className="text-p600 cursor-pointer"><Check size={14} /></button>
                    </div>
                  ) : (
                    <>
                      <GripVertical size={10} className="text-g200 opacity-0 group-hover:opacity-100 cursor-grab shrink-0 ml-1" />
                      <button onClick={() => setActiveId(sub.id)}
                        className={`flex items-center gap-2 pl-5 pr-3 py-1.5 rounded-lg text-sm transition cursor-pointer flex-1 text-left ${activeId === sub.id ? 'bg-p100 text-p700 font-medium' : 'text-g600 hover:bg-g50 hover:text-p900'}`}>
                        <span className="w-1.5 h-1.5 rounded-full shrink-0 opacity-60" style={{ backgroundColor: project.color }} />
                        <span className="truncate">{sub.name}</span>
                      </button>
                      <div className="flex opacity-0 group-hover:opacity-100 transition shrink-0">
                        <button onClick={() => setColorPicker({ id: sub.id, parentId: project.id })} className="text-g400 hover:text-p600 rounded p-0.5 cursor-pointer"><Palette size={10} /></button>
                        <button onClick={() => startRename(sub.id, sub.name, project.id)} className="text-g400 hover:text-p600 rounded p-0.5 cursor-pointer"><Pencil size={10} /></button>
                        <button onClick={() => setShowDeleteConfirm({ subId: sub.id, parentId: project.id, name: sub.name })} className="text-g400 hover:text-red-600 rounded p-0.5 cursor-pointer"><Trash2 size={10} /></button>
                      </div>
                    </>
                  )}

                  {/* Sub color picker */}
                  {colorPicker && colorPicker.id === sub.id && (
                    <div className="absolute left-[240px] bg-white border border-g100 rounded-lg shadow-lg p-2 flex gap-1.5 flex-wrap z-50 w-[160px]">
                      {PROJECT_COLORS.map(c => (
                        <button key={c} onClick={() => setProjectColor(sub.id, c, project.id)}
                          className="w-5 h-5 rounded-full cursor-pointer border-2 transition hover:scale-110"
                          style={{ backgroundColor: c, borderColor: sub.color === c ? '#1E0D4E' : 'transparent' }} />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        })}
      </aside>

      {/* Main */}
      <main className="flex-1 p-8 overflow-auto relative">
        {loadError && (
          <div className="mb-5 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-800">
            <div className="font-semibold">Can't reach the database.</div>
            <div className="text-xs mt-1">{loadError}</div>
            {loadError.toLowerCase().includes('schema cache') && (
              <div className="text-xs mt-2">
                The Supabase tables haven't been created yet. Open the{' '}
                <a href="https://supabase.com/dashboard/project/qjzcqknsitmzmczrmaha/sql/new" target="_blank" rel="noreferrer" className="text-p600 font-medium hover:underline">Supabase SQL editor</a>{' '}
                and run <code className="bg-white px-1 py-0.5 rounded">supabase/schema.sql</code> then{' '}
                <code className="bg-white px-1 py-0.5 rounded">supabase/migrations/001_shifts_settings_audit.sql</code> from this repo.
              </div>
            )}
          </div>
        )}
        <div className="flex justify-between items-start mb-8">
          <div>
            <h1 className="text-2xl font-semibold text-p900 tracking-tight flex items-center gap-2">
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: active.color }} />
              {active.name}
              {active.sub && <><ChevronRight size={16} className="text-g400" /><span className="text-p500">{active.sub}</span></>}
            </h1>
            <p className="text-sm text-g600 mt-1">Kanban Board</p>
          </div>
          <div className="flex gap-2.5">
            <button onClick={() => { const parent = projects.find(p => p.id === activeId || (p.subs || []).some(s => s.id === activeId)); if (parent) { setShowAddSub(parent.id); setNewSubName('') } }}
              className="px-4 py-2.5 border-[1.5px] border-g200 bg-white text-g600 rounded-xl text-sm font-medium hover:border-p300 hover:text-p600 transition cursor-pointer flex items-center gap-1.5">
              <FolderPlus size={14} /> Sub-project
            </button>
            <button onClick={handleAddCard} className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5">
              <Plus size={14} /> Add Card
            </button>
          </div>
        </div>

        {activeId && <KanbanBoard projectId={activeId} refreshKey={refreshKey} onCardClick={card => setEditCard(card)} />}
        {!loading && projects.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <FolderOpen size={48} className="text-g200 mb-3" />
            <h2 className="text-lg font-semibold text-p900 mb-1">No projects yet</h2>
            <p className="text-sm text-g600 mb-4 max-w-md">Create your first project to start tracking work on the kanban board. Default columns (Backlog / In Progress / Review / Done) are added automatically.</p>
            <button onClick={() => { setShowNewProject(true); setNewProjectName('') }} className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5"><Plus size={14} /> New project</button>
          </div>
        )}
        {editCard && <CardPanel card={editCard} projectId={activeId} onClose={() => setEditCard(null)} onSaved={handleCardSaved} />}
      </main>

      {/* Delete confirmation */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-p900/40 z-50 flex items-center justify-center" onClick={() => setShowDeleteConfirm(null)}>
          <div className="bg-white rounded-2xl p-7 w-[380px] shadow-2xl text-center" onClick={e => e.stopPropagation()}>
            <div className="w-13 h-13 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4"><Trash2 size={22} className="text-red-600" /></div>
            <h3 className="text-lg font-semibold text-p900 mb-2">Delete sub-project?</h3>
            <p className="text-sm text-g600 mb-6">"{showDeleteConfirm.name}" and all its cards will be permanently removed.</p>
            <div className="flex gap-2.5 justify-center">
              <button onClick={() => setShowDeleteConfirm(null)} className="px-5 py-2.5 border-[1.5px] border-g200 bg-white rounded-lg text-sm text-g600 cursor-pointer min-w-[100px]">Cancel</button>
              <button onClick={() => deleteSubProject(showDeleteConfirm.subId, showDeleteConfirm.parentId)} className="px-5 py-2.5 bg-red-600 text-white rounded-lg text-sm font-medium cursor-pointer min-w-[100px]">Delete</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
