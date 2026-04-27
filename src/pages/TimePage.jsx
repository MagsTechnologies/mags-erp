import { useEffect, useMemo, useState } from 'react'
import { Globe2, Clock, Phone, Search, AlertTriangle } from 'lucide-react'

function fmt(parts, now) {
  return new Intl.DateTimeFormat('en-US', parts).format(now)
}

function offset(tz, now) {
  return (
    new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' })
      .formatToParts(now)
      .find(p => p.type === 'timeZoneName')?.value ?? ''
  )
}

function isWorkHours(tz, now) {
  const h = Number(fmt({ timeZone: tz, hour: '2-digit', hour12: false }, now))
  return h >= 9 && h < 17
}

// Brand-purple swatches matching the time-zone fills in the map SVG (light → dark, west → east).
const US_ZONE_TINT = {
  PST: '#C58CDF',
  MST: '#A65EC9',
  CST: '#7B3FB8',
  EST: '#5E2F8C',
}
const US_ZONES = [
  { key: 'EST', sub: 'New York',    tz: 'America/New_York' },
  { key: 'CST', sub: 'Chicago',     tz: 'America/Chicago' },
  { key: 'MST', sub: 'Denver',      tz: 'America/Denver' },
  { key: 'PST', sub: 'Los Angeles', tz: 'America/Los_Angeles' },
]
const OTHER_ZONES = [
  { key: 'London', sub: 'London', tz: 'Europe/London' },
  { key: 'Riyadh', sub: 'Riyadh', tz: 'Asia/Riyadh' },
  { key: 'Dubai',  sub: 'Dubai',  tz: 'Asia/Dubai' },
]

// US state outbound-calling rules. Hours are in *that state's* local time.
// sunday/holiday: 'ok' = calls allowed, 'no' = no calls, 'late' = no calls before 12 PM,
// 'no-auto' = no auto-dialed calls. weekendVar = special weekend hours.
const STATE_CALLING = [
  { code: 'AL', name: 'Alabama',        tz: 'America/Chicago',                 start: 8,  end: 20, sunday: 'no',   holiday: 'no',  warn: true,  notes: '17 state holidays incl. Confederate Memorial Day, Mardi Gras' },
  { code: 'AK', name: 'Alaska',         tz: 'America/Anchorage',               start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'AZ', name: 'Arizona',        tz: 'America/Phoenix',                 start: 8,  end: 21, sunday: 'ok',   holiday: 'ok', notes: 'No DST — be careful in summer' },
  { code: 'AR', name: 'Arkansas',       tz: 'America/Chicago',                 start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'CA', name: 'California',     tz: 'America/Los_Angeles',             start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'CO', name: 'Colorado',       tz: 'America/Denver',                  start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'CT', name: 'Connecticut',    tz: 'America/New_York',                start: 9,  end: 20, sunday: 'ok',   holiday: 'ok', warn: true, notes: 'Up to $20K/violation; mandatory written consent' },
  { code: 'DE', name: 'Delaware',       tz: 'America/New_York',                start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'DC', name: 'D.C.',           tz: 'America/New_York',                start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'FL', name: 'Florida',        tz: 'America/New_York',                start: 8,  end: 20, sunday: 'ok',   holiday: 'ok', warn: true, notes: 'Max 3 calls / 24hrs same subject; aggressive plaintiff bar' },
  { code: 'GA', name: 'Georgia',        tz: 'America/New_York',                start: 8,  end: 21, sunday: 'ok',   holiday: 'ok', notes: 'Vicarious liability for vendors (SB 73)' },
  { code: 'HI', name: 'Hawaii',         tz: 'Pacific/Honolulu',                start: 8,  end: 21, sunday: 'ok',   holiday: 'ok', notes: 'No DST' },
  { code: 'ID', name: 'Idaho',          tz: 'America/Boise',                   start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'IL', name: 'Illinois',       tz: 'America/Chicago',                 start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'IN', name: 'Indiana',        tz: 'America/Indiana/Indianapolis',    start: 8,  end: 21, sunday: 'ok',   holiday: 'ok', notes: 'Split time zones' },
  { code: 'IA', name: 'Iowa',           tz: 'America/Chicago',                 start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'KS', name: 'Kansas',         tz: 'America/Chicago',                 start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'KY', name: 'Kentucky',       tz: 'America/New_York',                start: 10, end: 21, sunday: 'ok',   holiday: 'ok', warn: true, notes: 'Latest start in the country; $5K/violation' },
  { code: 'LA', name: 'Louisiana',      tz: 'America/Chicago',                 start: 8,  end: 20, sunday: 'no',   holiday: 'no', warn: true, notes: 'Mardi Gras, Good Friday, Election Day, All Saints' },
  { code: 'ME', name: 'Maine',          tz: 'America/New_York',                start: 9,  end: 17, sunday: 'no-auto', holiday: 'no-auto', weekdayOnly: true, warn: true, notes: 'Auto-dialing essentially banned to cells/residential; weekdays only' },
  { code: 'MD', name: 'Maryland',       tz: 'America/New_York',                start: 8,  end: 20, sunday: 'ok',   holiday: 'ok', warn: true, notes: 'Express written consent; max 3 attempts/24hrs' },
  { code: 'MA', name: 'Massachusetts',  tz: 'America/New_York',                start: 8,  end: 20, sunday: 'ok',   holiday: 'ok', warn: true },
  { code: 'MI', name: 'Michigan',       tz: 'America/Detroit',                 start: 9,  end: 21, sunday: 'ok',   holiday: 'ok', warn: true },
  { code: 'MN', name: 'Minnesota',      tz: 'America/Chicago',                 start: 9,  end: 21, sunday: 'ok',   holiday: 'ok', warn: true },
  { code: 'MS', name: 'Mississippi',    tz: 'America/Chicago',                 start: 8,  end: 20, sunday: 'no',   holiday: 'ok', warn: true, notes: 'Central Time' },
  { code: 'MO', name: 'Missouri',       tz: 'America/Chicago',                 start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'MT', name: 'Montana',        tz: 'America/Denver',                  start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'NE', name: 'Nebraska',       tz: 'America/Chicago',                 start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'NV', name: 'Nevada',         tz: 'America/Los_Angeles',             start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'NH', name: 'New Hampshire',  tz: 'America/New_York',                start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'NJ', name: 'New Jersey',     tz: 'America/New_York',                start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'NM', name: 'New Mexico',     tz: 'America/Denver',                  start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'NY', name: 'New York',       tz: 'America/New_York',                start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'NC', name: 'North Carolina', tz: 'America/New_York',                start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'ND', name: 'North Dakota',   tz: 'America/Chicago',                 start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'OH', name: 'Ohio',           tz: 'America/New_York',                start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'OK', name: 'Oklahoma',       tz: 'America/Chicago',                 start: 8,  end: 20, sunday: 'ok',   holiday: 'ok', warn: true, notes: 'Max 3 calls/24hrs same subject (OTSA)' },
  { code: 'OR', name: 'Oregon',         tz: 'America/Los_Angeles',             start: 8,  end: 21, sunday: 'ok',   holiday: 'ok', warn: true, notes: 'HB 3865 (eff Jan 2026): max 3 calls/24hrs, covers SMS' },
  { code: 'PA', name: 'Pennsylvania',   tz: 'America/New_York',                start: 8,  end: 21, sunday: 'late', holiday: 'ok', warn: true, notes: 'No calls before 12 PM on Sundays' },
  { code: 'RI', name: 'Rhode Island',   tz: 'America/New_York',                start: 9,  end: 18, sunday: 'no',   holiday: 'no', weekdayOnly: false, satStart: 10, satEnd: 17, warn: true, notes: 'Most restrictive in the country; criminal misdemeanor. Sat: 10 AM – 5 PM only.' },
  { code: 'SC', name: 'South Carolina', tz: 'America/New_York',                start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'SD', name: 'South Dakota',   tz: 'America/Chicago',                 start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'TN', name: 'Tennessee',      tz: 'America/Chicago',                 start: 8,  end: 21, sunday: 'ok',   holiday: 'ok', notes: 'SB 868 extends rules to SMS' },
  { code: 'TX', name: 'Texas',          tz: 'America/Chicago',                 start: 9,  end: 21, sunday: 'late', holiday: 'ok', warn: true, notes: 'No calls before 12 PM Sundays. SB 140 covers SMS; DTPA private actions.' },
  { code: 'UT', name: 'Utah',           tz: 'America/Denver',                  start: 8,  end: 21, sunday: 'no',   holiday: 'no', warn: true, notes: '$2,500/violation; registration required' },
  { code: 'VT', name: 'Vermont',        tz: 'America/New_York',                start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'VA', name: 'Virginia',       tz: 'America/New_York',                start: 8,  end: 21, sunday: 'ok',   holiday: 'ok', notes: 'SMS opt-outs honored 10 years (eff Jan 2026)' },
  { code: 'WA', name: 'Washington',     tz: 'America/Los_Angeles',             start: 8,  end: 20, sunday: 'ok',   holiday: 'ok', warn: true, notes: '$1,000/violation; covers vendors who "assist"' },
  { code: 'WV', name: 'West Virginia',  tz: 'America/New_York',                start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'WI', name: 'Wisconsin',      tz: 'America/Chicago',                 start: 8,  end: 21, sunday: 'ok',   holiday: 'ok' },
  { code: 'WY', name: 'Wyoming',        tz: 'America/Denver',                  start: 8,  end: 20, sunday: 'ok',   holiday: 'ok', warn: true, notes: 'Up to $10K/violation' },
]

// Returns one of: 'open' | 'closed-time' | 'closed-sunday' | 'closed-saturday' | 'restricted-late'
function callStatus(s, now) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: s.tz, hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false,
  }).formatToParts(now)
  const get = type => parts.find(p => p.type === type)?.value
  const hour = Number(get('hour'))
  const minute = Number(get('minute'))
  const weekday = get('weekday')      // 'Sun' | 'Mon' | ... 'Sat'
  const local = hour + minute / 60

  // Maine: weekdays only
  if (s.weekdayOnly && (weekday === 'Sat' || weekday === 'Sun')) return 'closed-weekend'

  // Saturday-only window (RI: 10–5)
  if (weekday === 'Sat' && s.satStart != null) {
    if (local < s.satStart || local >= s.satEnd) return 'closed-time'
    return 'open'
  }

  // Sunday rules
  if (weekday === 'Sun') {
    if (s.sunday === 'no' || s.sunday === 'no-auto') return 'closed-sunday'
    if (s.sunday === 'late' && local < 12) return 'restricted-late'
  }

  if (local < s.start || local >= s.end) return 'closed-time'
  return 'open'
}

const STATUS_STYLE = {
  'open':            { bg: 'bg-green-50',  border: 'border-green-200',  text: 'text-green-700',  dot: 'bg-green-500',  label: 'Can call' },
  'closed-time':     { bg: 'bg-g50',       border: 'border-g200',       text: 'text-g600',       dot: 'bg-g400',       label: 'Outside hours' },
  'closed-sunday':   { bg: 'bg-red-50',    border: 'border-red-200',    text: 'text-red-700',    dot: 'bg-red-500',    label: 'No Sunday calls' },
  'closed-weekend':  { bg: 'bg-red-50',    border: 'border-red-200',    text: 'text-red-700',    dot: 'bg-red-500',    label: 'Weekdays only' },
  'restricted-late': { bg: 'bg-amber-50',  border: 'border-amber-200',  text: 'text-amber-700',  dot: 'bg-amber-500',  label: 'After 12 PM only' },
}

function fmtHours(s) {
  const h = n => n === 12 ? '12 PM' : n > 12 ? `${n - 12} PM` : n === 0 ? '12 AM' : `${n} AM`
  return `${h(s.start)} – ${h(s.end)}`
}

function CallingHours({ now }) {
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return STATE_CALLING
    return STATE_CALLING.filter(s =>
      s.code.toLowerCase().includes(q) ||
      s.name.toLowerCase().includes(q),
    )
  }, [query])

  const stats = useMemo(() => {
    let open = 0, closed = 0, restricted = 0
    for (const s of STATE_CALLING) {
      const st = callStatus(s, now)
      if (st === 'open') open++
      else if (st === 'restricted-late') restricted++
      else closed++
    }
    return { open, closed, restricted }
  }, [now])

  return (
    <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6 mb-7">
      {/* Header + summary */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <h2 className="text-base font-semibold text-p900 flex items-center gap-2">
          <Phone size={16} className="text-p400" /> Calling Hours
        </h2>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-full bg-green-50 text-green-700 border border-green-200 font-medium">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5" />
            {stats.open} open now
          </span>
          {stats.restricted > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-medium">
              {stats.restricted} restricted
            </span>
          )}
          <span className="px-2.5 py-1 rounded-full bg-g50 text-g600 border border-g200 font-medium">
            {stats.closed} closed
          </span>
        </div>
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-g400 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search by state code (FL) or name (Florida)..."
          className="w-full pl-10 pr-4 py-2.5 border-[1.5px] border-g200 rounded-xl text-sm bg-white text-p900 outline-none focus:border-p400 placeholder:text-g400"
        />
      </div>

      {filtered.length === 0 && (
        <div className="text-center text-sm text-g500 py-8">No state matches "{query}".</div>
      )}

      {/* Cards */}
      <div className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
        {filtered.map(s => {
          const status = callStatus(s, now)
          const style = STATUS_STYLE[status]
          const localTime = fmt({ timeZone: s.tz, hour: 'numeric', minute: '2-digit', hour12: true }, now)
          return (
            <div
              key={s.code}
              className={`relative p-3 rounded-xl border ${style.border} ${style.bg} transition`}
              title={s.notes || ''}
            >
              <div className="flex items-baseline justify-between gap-2 mb-0.5">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-base font-bold text-p900 tracking-wide">{s.code}</span>
                  <span className="text-[11px] text-g500 truncate">{s.name}</span>
                </div>
                {s.warn && (
                  <AlertTriangle size={12} className="text-amber-500 shrink-0" />
                )}
              </div>
              <div className="text-sm font-bold text-p900 tabular-nums">{localTime}</div>
              <div className="text-[11px] text-g500 mb-1.5">{fmtHours(s)}</div>
              <div className={`inline-flex items-center gap-1.5 text-[10px] font-medium px-2 py-0.5 rounded-full ${style.text} bg-white/70`}>
                <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                {style.label}
              </div>
              {s.notes && (
                <div className="text-[10px] text-g500 mt-1.5 line-clamp-2">{s.notes}</div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ClockRow({ z, tint, now }) {
  const time = fmt({ timeZone: z.tz, hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true }, now)
  const off  = offset(z.tz, now)
  const work = isWorkHours(z.tz, now)
  return (
    <div className="flex items-center gap-3 p-3 rounded-xl border border-g100 bg-g50">
      <span className="w-3 h-3 rounded-full shrink-0" style={{ background: tint || '#7B3FB8' }} />
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-xs font-bold text-p900 tracking-wide uppercase">{z.key}</div>
          <div className="text-[10px] text-g400 font-medium tabular-nums">{off}</div>
        </div>
        <div className="text-base font-bold text-p900 tabular-nums leading-tight">{time}</div>
        <div className="text-[11px] text-g500 truncate">
          {z.sub} · {work ? <span className="text-green-700 font-medium">work hours</span> : <span>off hours</span>}
        </div>
      </div>
    </div>
  )
}

function WorldClocks({ now }) {
  const [view, setView] = useState('us')

  return (
    <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6 mb-7">
      {/* Header with toggle */}
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <h2 className="text-base font-semibold text-p900 flex items-center gap-2">
          <Globe2 size={16} className="text-p400" /> {view === 'us' ? 'United States' : 'World'}
        </h2>
        <div className="inline-flex bg-g50 border border-g100 rounded-full p-1">
          {[
            { k: 'us',    label: 'United States' },
            { k: 'other', label: 'Other' },
          ].map(o => (
            <button
              key={o.k}
              onClick={() => setView(o.k)}
              className={`px-3.5 py-1 text-xs font-medium rounded-full transition cursor-pointer ${
                view === o.k ? 'bg-p600 text-white shadow-sm' : 'text-g600 hover:text-p700'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {view === 'us' ? (
        <div className="grid gap-6 items-center" style={{ gridTemplateColumns: 'minmax(200px, 260px) 1fr' }}>
          <div className="flex flex-col gap-2.5">
            {US_ZONES.map(z => (
              <ClockRow key={z.key} z={z} tint={US_ZONE_TINT[z.key]} now={now} />
            ))}
          </div>
          <img
            src="/united-states-map.svg"
            alt="United States time zones"
            className="w-full h-auto block"
          />
        </div>
      ) : (
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
          {OTHER_ZONES.map(z => (
            <ClockRow key={z.key} z={z} now={now} />
          ))}
        </div>
      )}
    </div>
  )
}

export default function TimePage() {
  const [now, setNow] = useState(() => new Date())
  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const localTime = fmt({ hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }, now)
  const localDate = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, now)
  const estTime  = fmt({ timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }, now)
  const estOff   = offset('America/New_York', now)
  const estWork  = isWorkHours('America/New_York', now)

  return (
    <main className="flex-1 p-10 overflow-auto">
      {/* Header */}
      <div className="flex items-start justify-between mb-7 flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-p900 tracking-tight mb-1 flex items-center gap-2.5">
            <Clock size={26} className="text-p400" /> Time
          </h1>
          <p className="text-sm text-g600">Live clocks across the regions the team works in.</p>
        </div>
        <div className="text-right">
          <div className="text-[11px] font-semibold text-g400 uppercase tracking-widest mb-0.5">Your local time</div>
          <div className="text-2xl font-bold text-p900 tabular-nums">{localTime}</div>
          <div className="text-[11px] text-g500 mt-0.5">{localDate} · {localTz}</div>
        </div>
      </div>

      {/* Reference rail — EST since that's the team's primary working time zone */}
      <div className="bg-gradient-to-br from-p600 to-p800 rounded-2xl p-6 mb-7 relative overflow-hidden">
        <div className="absolute -right-5 -top-5 w-[120px] h-[120px] bg-white/[0.06] rounded-full" />
        <div className="absolute right-[60px] -bottom-[30px] w-20 h-20 bg-white/[0.04] rounded-full" />
        <div className="flex items-center justify-between gap-3 mb-2 relative">
          <div className="text-[11px] font-semibold text-white/60 uppercase tracking-widest flex items-center gap-1.5">
            <Globe2 size={12} /> Eastern Time · working hours
          </div>
          <div className={`text-[11px] font-medium px-2 py-0.5 rounded-full inline-flex items-center gap-1.5 ${
            estWork ? 'bg-green-400/20 text-green-100 border border-green-300/40'
                    : 'bg-white/10 text-white/80 border border-white/20'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${estWork ? 'bg-green-300' : 'bg-white/60'}`} />
            {estWork ? 'In work hours' : 'Outside work hours'}
          </div>
        </div>
        <div className="text-4xl font-bold text-white tabular-nums tracking-tight relative">{estTime}</div>
        <div className="text-sm text-white/70 mt-1 relative">{estOff} · the team's primary working time zone.</div>
      </div>

      <WorldClocks now={now} />

      <CallingHours now={now} />
    </main>
  )
}
