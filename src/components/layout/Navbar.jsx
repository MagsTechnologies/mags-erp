import { useAuthStore } from '../../store/authStore'
import { NavLink } from 'react-router-dom'

const NAV_ITEMS = [
  { to: '/hr', label: 'HR' },
  { to: '/projects', label: 'Projects' },
  { to: '/crm', label: 'CRM' },
  { to: '/finance', label: 'Finance' },
  { to: '/billing', label: 'Billing' },
  { to: '/whiteboard', label: 'Whiteboard' },
  { to: '/sharely', label: 'Sharely' },
  { to: '/admin', label: 'Admin' },
]

export default function Navbar() {
  const { profile, signOut, getInitials } = useAuthStore()

  return (
    <nav className="bg-white border-b border-g100 px-8 h-16 flex items-center justify-between sticky top-0 z-50">
      <div className="flex items-center gap-10">
        <div className="flex items-center gap-1.5">
          <span className="text-xl font-bold text-p600 tracking-tight">MAGS</span>
          <span className="text-[10px] text-p400 align-super">&trade;</span>
          <span className="text-[10px] bg-p100 text-p600 px-1.5 py-0.5 rounded-full font-medium ml-1">Employee Portal</span>
        </div>
        <div className="flex gap-1">
          {NAV_ITEMS.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `px-3.5 py-1.5 text-sm rounded-lg transition cursor-pointer ${
                  isActive
                    ? 'text-p600 bg-p100 font-medium'
                    : 'text-g600 hover:text-p900 hover:bg-g50'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2.5 px-3 py-1 border-[1.5px] border-g200 rounded-full cursor-pointer hover:border-p300 transition">
          <div className="w-8 h-8 rounded-full bg-p600 text-white flex items-center justify-center text-xs font-semibold">
            {getInitials()}
          </div>
          <span className="text-sm font-medium text-p900">{profile?.name || 'User'}</span>
        </div>
        <button
          onClick={signOut}
          className="px-4 py-1.5 border-[1.5px] border-g200 rounded-lg bg-white text-sm font-medium text-g600 hover:border-p300 hover:text-p600 transition cursor-pointer"
        >
          Sign out
        </button>
      </div>
    </nav>
  )
}
