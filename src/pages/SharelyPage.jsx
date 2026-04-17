import { useState } from 'react'

const ICONS = {
  folder: '\uD83D\uDCC1', pdf: '\uD83D\uDCC4', docx: '\uD83D\uDCDD', xlsx: '\uD83D\uDCCA', other: '\uD83D\uDCC2'
}

const DEMO_FS = [
  { id: 'f1', name: 'HR Documents', type: 'folder', modified: 'Apr 15, 2026', size: 0, children: [
    { id: 'd1', name: 'Leave Policy 2026.pdf', type: 'pdf', modified: 'Apr 10, 2026', size: 245000 },
    { id: 'd2', name: 'Employment Contract.docx', type: 'docx', modified: 'Feb 15, 2026', size: 98000 },
    { id: 'd3', name: 'Org Chart Q2 2026.pdf', type: 'pdf', modified: 'Apr 1, 2026', size: 560000 },
  ]},
  { id: 'f2', name: 'Legal', type: 'folder', modified: 'Apr 12, 2026', size: 0, children: [
    { id: 'd4', name: 'NDA Template.docx', type: 'docx', modified: 'Jan 1, 2026', size: 112000 },
    { id: 'd5', name: 'BCG Contract Q1.pdf', type: 'pdf', modified: 'Feb 1, 2026', size: 890000 },
    { id: 'd6', name: 'ZLEND MSA v3.pdf', type: 'pdf', modified: 'Apr 12, 2026', size: 1200000 },
  ]},
  { id: 'f3', name: 'Projects', type: 'folder', modified: 'Apr 16, 2026', size: 0, children: [
    { id: 'd7', name: 'Portal Spec v2.pdf', type: 'pdf', modified: 'Apr 16, 2026', size: 445000 },
    { id: 'd8', name: 'Design System.figma', type: 'other', modified: 'Apr 10, 2026', size: 2100000 },
    { id: 'd9', name: 'Tech Proposal v3.pdf', type: 'pdf', modified: 'Apr 14, 2026', size: 678000 },
  ]},
  { id: 'f4', name: 'Finance', type: 'folder', modified: 'Apr 5, 2026', size: 0, children: [
    { id: 'd10', name: 'Q1 2026 Report.xlsx', type: 'xlsx', modified: 'Apr 5, 2026', size: 456000 },
    { id: 'd11', name: 'Budget Plan 2026.xlsx', type: 'xlsx', modified: 'Mar 1, 2026', size: 312000 },
  ]},
]

function fmtSize(b) {
  if (!b) return '--'
  if (b < 1024) return b + 'B'
  if (b < 1048576) return (b / 1024).toFixed(1) + 'KB'
  return (b / 1048576).toFixed(1) + 'MB'
}

export default function SharelyPage() {
  const [path, setPath] = useState([])
  const [search, setSearch] = useState('')
  const [view, setView] = useState('grid')

  const getCurrentItems = () => {
    let items = DEMO_FS
    for (const id of path) {
      const folder = items.find(i => i.id === id)
      if (folder?.children) items = folder.children
      else break
    }
    if (search) {
      const q = search.toLowerCase()
      const flatten = (items) => items.reduce((acc, i) => {
        acc.push(i)
        if (i.children) acc.push(...flatten(i.children))
        return acc
      }, [])
      return flatten(DEMO_FS).filter(i => i.name.toLowerCase().includes(q))
    }
    return items
  }

  const items = getCurrentItems()
  const breadcrumb = ['Home']
  let tempItems = DEMO_FS
  for (const id of path) {
    const f = tempItems.find(i => i.id === id)
    if (f) { breadcrumb.push(f.name); tempItems = f.children || [] }
  }

  return (
    <div className="flex h-[calc(100vh-64px)] overflow-hidden">
      {/* Sidebar */}
      <aside className="w-[220px] bg-white border-r border-g100 p-4 flex flex-col shrink-0">
        <div className="flex items-center gap-2.5 px-2.5 pb-3 mb-2">
          <div className="w-8 h-8 bg-p600 rounded-lg flex items-center justify-center text-white text-sm font-bold">S</div>
          <div><div className="text-sm font-bold text-p900 tracking-tight">Sharely</div><div className="text-[10px] text-g400">MAGS Document Hub</div></div>
        </div>
        {[
          { text: 'Home', onClick: () => { setPath([]); setSearch('') } },
          { text: 'My Files', onClick: () => { setPath([]); setSearch('') } },
          { text: 'Shared with Me' },
          { text: 'Recent' },
          { text: 'Starred' },
        ].map((item, i) => (
          <button key={i} onClick={item.onClick} className="w-full text-left px-2.5 py-2 rounded-lg text-sm text-g600 hover:bg-g50 hover:text-p900 transition cursor-pointer">{item.text}</button>
        ))}
        <div className="mt-auto px-2.5 pt-3">
          <div className="text-xs text-g400 mb-1.5">Storage used</div>
          <div className="bg-gray-100 rounded-full h-1.5 overflow-hidden"><div className="bg-p600 w-[34%] h-full rounded-full" /></div>
          <div className="text-xs text-g400 mt-1">3.4 GB of 10 GB</div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Topbar */}
        <div className="bg-white border-b border-g100 px-5 py-3 flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1 text-sm text-g400 flex-1">
            {breadcrumb.map((b, i) => (
              <span key={i} className="flex items-center gap-1">
                {i > 0 && <span className="text-g200 text-xs">&rsaquo;</span>}
                <span onClick={() => setPath(path.slice(0, i))} className={`cursor-pointer ${i === breadcrumb.length - 1 ? 'text-p900 font-semibold' : 'text-p600 font-medium hover:underline'}`}>{b}</span>
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2 bg-g50 border-[1.5px] border-g100 rounded-lg px-3 py-1.5">
            <span className="text-g400 text-sm">&#128269;</span>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search files..." className="bg-transparent outline-none text-sm w-[180px] text-p900 placeholder:text-g400" />
          </div>
          <button className="px-3.5 py-1.5 bg-p600 text-white rounded-lg text-sm font-medium hover:bg-p700 transition cursor-pointer">Upload</button>
          <div className="flex border-[1.5px] border-g100 rounded-lg overflow-hidden">
            <button onClick={() => setView('grid')} className={`px-2.5 py-1.5 text-sm cursor-pointer ${view === 'grid' ? 'bg-p100 text-p600' : 'text-g400'}`}>&#9638;</button>
            <button onClick={() => setView('list')} className={`px-2.5 py-1.5 text-sm cursor-pointer ${view === 'list' ? 'bg-p100 text-p600' : 'text-g400'}`}>&#9776;</button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-g400 gap-3">
              <div className="text-6xl opacity-30">&#128194;</div>
              <div className="text-sm font-medium">This folder is empty</div>
            </div>
          ) : view === 'grid' ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3">
              {items.map(item => (
                <div key={item.id} onClick={() => item.type === 'folder' && setPath([...path, item.id])} className="bg-white border-[1.5px] border-g100 rounded-xl p-4 cursor-pointer hover:border-p600 hover:shadow-lg hover:shadow-p600/10 transition text-center">
                  <div className="text-4xl mb-2">{ICONS[item.type] || ICONS.other}</div>
                  <div className="text-sm font-medium text-p900 truncate">{item.name}</div>
                  <div className="text-xs text-g400 mt-1">{item.type === 'folder' ? `${item.children?.length || 0} items` : fmtSize(item.size)}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white border-[1.5px] border-g100 rounded-xl overflow-hidden">
              {items.map(item => (
                <div key={item.id} onClick={() => item.type === 'folder' && setPath([...path, item.id])} className="flex items-center gap-3 px-4 py-3 border-b border-g50 last:border-0 cursor-pointer hover:bg-p50 transition">
                  <span className="text-xl">{ICONS[item.type] || ICONS.other}</span>
                  <span className="text-sm font-medium text-p900 flex-1">{item.name}</span>
                  <span className="text-xs text-g400 w-[120px]">{item.modified}</span>
                  <span className="text-xs text-g400 w-[80px]">{fmtSize(item.size)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
