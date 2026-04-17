import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function OrgPage() {
  const [employees, setEmployees] = useState([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    loadEmployees()
  }, [])

  async function loadEmployees() {
    const { data } = await supabase
      .from('employees')
      .select('*')
      .order('name')
    if (data) setEmployees(data)
  }

  const filtered = employees.filter(e => {
    if (filter !== 'all' && e.department?.toLowerCase() !== filter) return false
    if (search && !e.name.toLowerCase().includes(search.toLowerCase()) && !e.role.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  const deptColors = {
    executive: 'bg-p100 text-p700',
    technology: 'bg-blue-50 text-blue-700',
    legal: 'bg-amber-50 text-amber-800',
    finance: 'bg-green-50 text-green-700',
    sales: 'bg-rose-50 text-rose-700',
  }

  return (
    <div>
      <div className="flex justify-between items-start mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-p900 tracking-tight">Organisation Structure</h1>
          <p className="text-sm text-g600 mt-1">MAGS Group &middot; {employees.length} team members</p>
        </div>
        <button className="px-5 py-2.5 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer">
          + Add Member
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Staff', val: employees.length, sub: 'Active' },
          { label: 'Engineering', val: employees.filter(e => e.department === 'technology').length, sub: 'Tech team' },
          { label: 'Departments', val: 5, sub: 'Active' },
          { label: 'Open Roles', val: 4, sub: '2 engineering' },
        ].map((s, i) => (
          <div key={i} className="bg-white border-[1.5px] border-g100 rounded-2xl p-5">
            <div className="text-xs text-g400 font-medium uppercase tracking-wider mb-2">{s.label}</div>
            <div className="text-3xl font-bold text-p900 tracking-tight">{s.val}</div>
            <div className="text-xs text-p500 mt-1 font-medium">{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-7 items-center flex-wrap">
        <input
          className="px-4 py-2 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none w-[260px] focus:border-p500 focus:ring-3 focus:ring-p600/10 placeholder:text-g400"
          placeholder="Search by name or role..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        {['all', 'technology', 'sales', 'executive'].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3.5 py-1.5 border-[1.5px] rounded-full text-sm cursor-pointer transition ${
              filter === f
                ? 'border-p500 bg-p100 text-p700'
                : 'border-g200 bg-white text-g600 hover:border-p500'
            }`}
          >
            {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {/* Employee grid */}
      <div className="bg-white rounded-3xl border-[1.5px] border-g100 p-8">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
          {filtered.map(emp => {
            const initials = emp.name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase()
            const dept = emp.department?.toLowerCase() || 'executive'
            const deptCls = deptColors[dept] || 'bg-gray-100 text-gray-600'
            return (
              <div key={emp.id} className="bg-white border-[1.5px] border-g200 rounded-2xl p-4 hover:border-p300 hover:shadow-lg hover:shadow-p600/10 transition cursor-pointer relative overflow-hidden group">
                <div className="absolute top-0 left-0 right-0 h-[3px] bg-p500 opacity-0 group-hover:opacity-100 transition" />
                <div className="w-11 h-11 rounded-full bg-p600 text-white flex items-center justify-center text-sm font-semibold mx-auto mb-2.5">
                  {initials}
                </div>
                <div className="text-sm font-semibold text-p900 text-center mb-0.5 truncate">{emp.name}</div>
                <div className="text-xs text-g600 text-center leading-snug mb-2">{emp.role}</div>
                <div className="text-center">
                  <span className={`inline-block text-xs px-2 py-0.5 rounded-full font-medium ${deptCls}`}>
                    {emp.department || 'General'}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
        {filtered.length === 0 && (
          <div className="text-center py-12 text-g400">
            {employees.length === 0 ? 'Connect to Supabase to see employees.' : 'No employees match your search.'}
          </div>
        )}
      </div>
    </div>
  )
}
