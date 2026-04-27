import { NavLink, useLocation } from 'react-router-dom'

// Item shapes:
//   { divider: true }
//   { label: 'Section heading' }
//   { text, to, end?, icon, badge? }                    // route-based
//   { text, key, onClick, active?, icon, badge? }       // button-based (stateful pages)
export default function Sidebar({ label, items }) {
  const { pathname } = useLocation()

  function isActive(item) {
    if (item.onClick) return !!item.active
    if (!item.to) return false
    if (item.end) return pathname === item.to
    return pathname === item.to || pathname.startsWith(item.to + '/')
  }

  const baseBtn =
    'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition text-left cursor-pointer w-full no-underline'
  const inactiveBtn = 'text-g600 hover:bg-g50 hover:text-p900'
  const activeBtn = 'bg-p100 text-p700 font-medium'

  return (
    <aside className="w-[220px] bg-white border-r border-g100 p-6 flex flex-col gap-0.5 min-h-[calc(100vh-64px)] shrink-0">
      {label && (
        <div className="text-xs font-semibold text-g400 uppercase tracking-widest px-3 pb-1.5 pt-3.5">
          {label}
        </div>
      )}

      {items.map((item, i) => {
        if (item.divider) return <div key={`d-${i}`} className="h-px bg-g100 my-3" />

        if (item.label && !item.to && !item.onClick) {
          return (
            <div
              key={`l-${i}`}
              className="text-[11px] font-semibold text-g400 uppercase tracking-widest px-3 pt-3 pb-1"
            >
              {item.label}
            </div>
          )
        }

        const active = isActive(item)
        const cls = `${baseBtn} ${active ? activeBtn : inactiveBtn}`
        const itemKey = item.to || item.key || `i-${i}`

        const inner = (
          <>
            {item.icon && <span className="text-base shrink-0">{item.icon}</span>}
            <span className="flex-1">{item.text}</span>
            {item.badge != null && (
              <span
                className={`text-[10px] min-w-[20px] h-5 px-1.5 flex items-center justify-center rounded-full font-semibold ${
                  active ? 'bg-p600 text-white' : 'bg-g100 text-g600'
                }`}
              >
                {item.badge}
              </span>
            )}
          </>
        )

        if (item.onClick) {
          return (
            <button key={itemKey} onClick={item.onClick} className={cls}>
              {inner}
            </button>
          )
        }

        return (
          <NavLink
            key={itemKey}
            to={item.to}
            end={item.end}
            className={({ isActive: navActive }) =>
              `${baseBtn} ${navActive ? activeBtn : inactiveBtn}`
            }
          >
            {item.icon && <span className="text-base shrink-0">{item.icon}</span>}
            <span className="flex-1">{item.text}</span>
            {item.badge != null && (
              <span
                className={`text-[10px] min-w-[20px] h-5 px-1.5 flex items-center justify-center rounded-full font-semibold ${
                  active ? 'bg-p600 text-white' : 'bg-g100 text-g600'
                }`}
              >
                {item.badge}
              </span>
            )}
          </NavLink>
        )
      })}
    </aside>
  )
}
