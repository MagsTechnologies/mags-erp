import { NavLink } from 'react-router-dom'

export default function Sidebar({ label, items }) {
  return (
    <aside className="w-[220px] bg-white border-r border-g100 p-6 flex flex-col gap-0.5 min-h-[calc(100vh-64px)] shrink-0">
      <div className="text-xs font-semibold text-g400 uppercase tracking-widest px-3 pb-1.5 pt-3.5">
        {label}
      </div>
      {items.map((item, i) => {
        if (item.divider) {
          return <div key={i} className="h-px bg-g100 my-3" />
        }
        if (item.label && !item.to) {
          return (
            <div key={i} className="text-xs font-semibold text-g400 uppercase tracking-widest px-3 pb-1.5 pt-3.5">
              {item.label}
            </div>
          )
        }
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition ${
                isActive
                  ? 'bg-p100 text-p700 font-medium'
                  : 'text-g600 hover:bg-g50 hover:text-p900'
              }`
            }
          >
            {item.icon && <span className="text-base">{item.icon}</span>}
            {item.text}
          </NavLink>
        )
      })}
    </aside>
  )
}
