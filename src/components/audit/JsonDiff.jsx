// Simple JSONB diff renderer used by the audit log viewer.
//
// Highlights:
//   - removed keys (red, with strike-through value)
//   - added keys   (green)
//   - changed keys (amber, before / after side-by-side)
//   - unchanged keys (collapsed by default)

const HIDE_KEYS = new Set(['updated_at']) // noise we don't want to show

function summarize(v) {
  if (v === null || v === undefined) return <span className="text-g400 italic">null</span>
  if (typeof v === 'boolean') return <span className="text-blue-700">{String(v)}</span>
  if (typeof v === 'number')  return <span className="text-blue-700 tabular-nums">{v}</span>
  if (typeof v === 'string') {
    if (v.length > 80) return <span title={v}>{v.slice(0, 77)}…</span>
    return v
  }
  return <code className="text-[11px]">{JSON.stringify(v)}</code>
}

function isEqual(a, b) {
  if (a === b) return true
  if (a === null || b === null) return a === b
  if (typeof a !== typeof b) return false
  if (typeof a === 'object') return JSON.stringify(a) === JSON.stringify(b)
  return false
}

export default function JsonDiff({ oldValues, newValues }) {
  const old = oldValues || {}
  const neu = newValues || {}
  const allKeys = Array.from(new Set([...Object.keys(old), ...Object.keys(neu)]))
    .filter(k => !HIDE_KEYS.has(k))
    .sort()

  const buckets = { changed: [], added: [], removed: [], same: [] }
  allKeys.forEach(k => {
    const inOld = k in old
    const inNew = k in neu
    if (inOld && inNew) {
      if (isEqual(old[k], neu[k])) buckets.same.push(k)
      else buckets.changed.push(k)
    } else if (inNew) {
      buckets.added.push(k)
    } else {
      buckets.removed.push(k)
    }
  })

  if (buckets.changed.length === 0 && buckets.added.length === 0 && buckets.removed.length === 0) {
    return <div className="text-xs text-g400 italic">No field-level changes.</div>
  }

  return (
    <div className="space-y-3 text-xs">
      {buckets.changed.length > 0 && (
        <Section title="Changed" count={buckets.changed.length} cls="bg-amber-50 border-amber-200">
          <table className="w-full">
            <thead>
              <tr className="text-[10px] uppercase tracking-wider text-g500">
                <th className="text-left font-semibold py-1 w-1/3">Field</th>
                <th className="text-left font-semibold py-1">Before</th>
                <th className="text-left font-semibold py-1">After</th>
              </tr>
            </thead>
            <tbody>
              {buckets.changed.map(k => (
                <tr key={k} className="border-t border-amber-200/50">
                  <td className="py-1.5 pr-2 font-mono text-g700 align-top">{k}</td>
                  <td className="py-1.5 pr-2 text-rose-700 line-through align-top break-all">{summarize(old[k])}</td>
                  <td className="py-1.5 pr-2 text-green-700 align-top break-all">{summarize(neu[k])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      {buckets.added.length > 0 && (
        <Section title="Added" count={buckets.added.length} cls="bg-green-50 border-green-200">
          <ul className="space-y-1">
            {buckets.added.map(k => (
              <li key={k} className="flex gap-2">
                <span className="font-mono text-g700 w-1/3 shrink-0">{k}</span>
                <span className="text-green-700 break-all">{summarize(neu[k])}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {buckets.removed.length > 0 && (
        <Section title="Removed" count={buckets.removed.length} cls="bg-rose-50 border-rose-200">
          <ul className="space-y-1">
            {buckets.removed.map(k => (
              <li key={k} className="flex gap-2">
                <span className="font-mono text-g700 w-1/3 shrink-0">{k}</span>
                <span className="text-rose-700 line-through break-all">{summarize(old[k])}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  )
}

function Section({ title, count, cls, children }) {
  return (
    <div className={`rounded-lg border ${cls} p-3`}>
      <div className="text-[10px] uppercase tracking-wider text-g500 font-semibold mb-2">{title} ({count})</div>
      {children}
    </div>
  )
}
