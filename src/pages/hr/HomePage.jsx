import { useEffect, useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { Kanban, Users, Clock, Mail, ArrowRight, Bell, ExternalLink } from 'lucide-react'

// Logo helpers — no local files. Pick per-brand from the best source available:
//   logos:        full-color brand SVGs from Iconify
//   devicon:      full-color brand SVGs from Iconify (devicon set)
//   simple-icons: monochrome SVGs tinted to brand color via ?color
//   ms():         Microsoft's own Fluent product icon CDN (current office.com icons)
//   ddg:          DuckDuckGo favicon proxy (last resort, raster)
const lg   = (slug) => `https://api.iconify.design/logos:${slug}.svg`
const dv   = (slug) => `https://api.iconify.design/devicon:${slug}.svg`
const si   = (slug, hex) => `https://api.iconify.design/simple-icons:${slug}.svg?color=%23${hex}`
const ms   = (slug) => `https://res-1.cdn.office.net/files/fabric-cdn-prod_20230815.001/assets/brand-icons/product/svg/${slug}_48x1.svg`
const ddg  = (host) => `https://icons.duckduckgo.com/ip3/${host}.ico`

const QUICK_LINK_GROUPS = [
  {
    title: 'Mail',
    links: [
      { name: 'Zoho Mail', url: 'https://mail.zoho.com',     icon: ddg('mail.zoho.com') },
      { name: 'Gmail',     url: 'https://mail.google.com',   icon: lg('google-gmail') },
      { name: 'Outlook',   url: 'https://outlook.office.com', icon: ms('outlook') },
    ],
  },
  {
    title: 'Calendars',
    links: [
      { name: 'Zoho Calendar',   url: 'https://calendar.zoho.com',   icon: ddg('calendar.zoho.com') },
      { name: 'Google Calendar', url: 'https://calendar.google.com', icon: lg('google-calendar') },
    ],
  },
  {
    title: 'Cloud',
    links: [
      { name: 'Drive',      url: 'https://drive.google.com',                 icon: lg('google-drive') },
      { name: 'Docs',       url: 'https://docs.google.com',                  icon: si('googledocs',   '4285F4') },
      { name: 'Sheets',     url: 'https://sheets.google.com',                icon: si('googlesheets', '34A853') },
      { name: 'Slides',     url: 'https://slides.google.com',                icon: si('googleslides', 'F4B400') },
      { name: 'Excel',      url: 'https://www.office.com/launch/excel',      icon: ms('excel') },
      { name: 'SharePoint', url: 'https://www.office.com/launch/sharepoint', icon: ms('sharepoint') },
      { name: 'Hostinger',  url: 'https://hpanel.hostinger.com',             icon: si('hostinger', '673DE6') },
      { name: 'GitHub',     url: 'https://github.com',                       icon: lg('github-icon') },
      { name: 'Supabase',   url: 'https://supabase.com/dashboard',           icon: lg('supabase-icon') },
    ],
  },
  {
    title: 'Debt Settlement',
    links: [
      { name: 'Set Forth', url: 'https://client.forthcrm.com/login.php?goto=%2Findex.php%3Fmodule%3Ddashboard%26page%3Dindex', icon: ddg('setforth.com') },
      { name: 'EVVO',      url: 'https://evvofinancial.com',                                                                   icon: ddg('evvofinancial.com') },
      { name: 'Credo CRM', url: 'https://credocrm.com',                                                                        icon: ddg('credocrm.com') },
    ],
  },
  {
    title: 'Design',
    links: [
      { name: 'Canva',  url: 'https://www.canva.com', icon: ddg('canva.com') },
      { name: 'Miro',   url: 'https://miro.com',      icon: lg('miro') },
      { name: 'Claude', url: 'https://claude.ai',     icon: lg('claude-icon') },
    ],
  },
  {
    title: 'Comms',
    links: [
      { name: 'Slack',     url: 'https://slack.com/signin', icon: lg('slack-icon') },
      { name: 'Teams',     url: 'https://teams.microsoft.com', icon: ms('teams') },
      { name: 'Meet',      url: 'https://meet.google.com',  icon: lg('google-meet') },
      { name: 'WhatsApp',  url: 'https://web.whatsapp.com', icon: lg('whatsapp-icon') },
      { name: 'Talkroute', url: 'https://talkroute.com',    icon: ddg('talkroute.com') },
      { name: 'tl;dv',     url: 'https://tldv.io',          icon: ddg('tldv.io') },
    ],
  },
]

const QUOTES = [
  { text: "The brain is a wonderful organ. It starts working the moment you get up in the morning and does not stop until you get into the office.", author: "Robert Frost" },
  { text: "Hard work never killed anyone, but why take the chance?", author: "Edgar Bergen" },
  { text: "I always arrive late at the office, but I make up for it by leaving early.", author: "Charles Lamb" },
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "Doing nothing is very hard to do. You never know when you're finished.", author: "Leslie Nielsen" },
  { text: "By working faithfully eight hours a day you may eventually get to be boss and work twelve hours a day.", author: "Robert Frost" },
  { text: "Teamwork means never having to take all the blame yourself.", author: "Anonymous" },
  { text: "Never put off until tomorrow what you can avoid altogether.", author: "Anonymous" },
]


const MODULE_COLORS = {
  kanban_cards: '#2563EB', crm_contacts: '#9333EA', crm_notes: '#9333EA',
  leave_requests: '#16A34A', invoices: '#D97706', employees: '#0891B2',
  expenses: '#DC2626', payroll_runs: '#B45309', announcements: '#6B2FCC',
  files: '#0D9488', default: '#6B2FCC',
}
const MODULE_SECTIONS = {
  kanban_cards: 'Projects', crm_contacts: 'CRM', crm_notes: 'CRM',
  leave_requests: 'HR', invoices: 'Billing', employees: 'HR',
  expenses: 'Finance', payroll_runs: 'Finance', announcements: 'HR',
  files: 'Documents',
}

function relTime(iso) {
  if (!iso) return ''
  const diff = (Date.now() - new Date(iso).getTime()) / 1000
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)} hours ago`
  if (diff < 172800) return 'Yesterday'
  return `${Math.floor(diff / 86400)} days ago`
}

export default function HomePage() {
  const profile = useAuthStore(s => s.profile)
  const navigate = useNavigate()
  const [projects, setProjects] = useState([])
  const [activities, setActivities] = useState([])
  const [stats, setStats] = useState({ team: 0, contacts: 0 })
  const [loading, setLoading] = useState(true)
  const [activeQuickCategory, setActiveQuickCategory] = useState('All')

  useEffect(() => { loadData() }, [profile?.id])

  async function loadData() {
    setLoading(true)
    try {
      const [projRes, actRes, teamRes, contactsRes] = await Promise.all([
        supabase.from('projects').select('id, name, color, status').is('parent_id', null).limit(6),
        supabase.from('audit_log').select('user_id, action, table_name, created_at, new_data').order('created_at', { ascending: false }).limit(10),
        supabase.from('employees').select('id', { count: 'exact', head: true }).eq('status', 'active'),
        supabase.from('crm_contacts').select('id', { count: 'exact', head: true }),
      ])

      const projects = projRes.data || []
      if (projects.length > 0) {
        const ids = projects.map(p => p.id)
        const { data: cards } = await supabase.from('kanban_cards').select('project_id, column_id').in('project_id', ids)
        const { data: cols } = await supabase.from('kanban_columns').select('id, name, project_id').in('project_id', ids)
        const doneColIds = new Set((cols || []).filter(c => /done|complete/i.test(c.name)).map(c => c.id))
        const counts = {}
        ;(cards || []).forEach(c => {
          counts[c.project_id] ||= { total: 0, done: 0 }
          counts[c.project_id].total += 1
          if (doneColIds.has(c.column_id)) counts[c.project_id].done += 1
        })
        setProjects(projects.map(p => ({
          ...p,
          total: counts[p.id]?.total || 0,
          done: counts[p.id]?.done || 0,
          inprog: (counts[p.id]?.total || 0) - (counts[p.id]?.done || 0),
        })))
      } else {
        setProjects([])
      }

      const actRows = (actRes.data || []).map((a, i) => ({
        id: i + '-' + (a.created_at || ''),
        who: a.new_data?.title || a.new_data?.name || a.new_data?.first_name || '—',
        initials: '•',
        action: a.action === 'create' ? 'created' : a.action === 'update' ? 'updated' : 'deleted',
        target: a.table_name,
        section: MODULE_SECTIONS[a.table_name] || 'System',
        time: relTime(a.created_at),
        color: MODULE_COLORS[a.table_name] || MODULE_COLORS.default,
      }))
      setActivities(actRows)

      setStats({
        team: teamRes.count ?? 0,
        contacts: contactsRes.count ?? 0,
      })
    } catch (err) {
      console.error('HomePage loadData failed', err)
      setProjects([]); setActivities([]); setStats({ team: 0, contacts: 0 })
    } finally {
      setLoading(false)
    }
  }

  const now = new Date()
  const firstName = (profile?.name || (profile?.first_name ? profile.first_name : 'there')).split(' ')[0]
  const timeOfDay = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening'
  const dateStr = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const quote = QUOTES[(now.getDay() + now.getDate()) % QUOTES.length]

  return (
    <div className="w-full">
      <div className="mb-7">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold text-p900 tracking-tight mb-1">{timeOfDay}, {firstName}!</h1>
            <p className="text-sm text-g600">{dateStr}</p>
          </div>
          <div className="text-right text-xs text-g400">
            <div className="text-sm font-medium text-g600">MAGS Group</div>
            <div>Employee Portal</div>
          </div>
        </div>
      </div>

      <div className="bg-gradient-to-br from-p600 to-p800 rounded-2xl p-6 mb-7 relative overflow-hidden">
        <div className="absolute -right-5 -top-5 w-[120px] h-[120px] bg-white/[0.06] rounded-full" />
        <div className="absolute right-[60px] -bottom-[30px] w-20 h-20 bg-white/[0.04] rounded-full" />
        <div className="text-[11px] font-semibold text-white/60 uppercase tracking-widest mb-3 flex items-center gap-1.5">
          <Mail size={12} /> Quote of the Day
        </div>
        <p className="text-[17px] text-white font-normal leading-relaxed italic max-w-[700px] relative z-10">"{quote.text}"</p>
        <p className="mt-3 text-sm text-white/70 font-medium">&mdash; {quote.author}</p>
      </div>

      <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6 mb-7">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-p900 flex items-center gap-2">
            <ExternalLink size={16} className="text-p400" /> Quick Links
          </h2>
        </div>

        {/* Sub-nav: category filter */}
        <div className="flex flex-wrap gap-1.5 mb-5 pb-4 border-b border-g100">
          {['All', ...QUICK_LINK_GROUPS.map(g => g.title)].map(cat => {
            const active = activeQuickCategory === cat
            return (
              <button
                key={cat}
                onClick={() => setActiveQuickCategory(cat)}
                className={`px-3 py-1.5 text-xs rounded-full transition cursor-pointer font-medium ${
                  active
                    ? 'bg-p600 text-white shadow-sm'
                    : 'bg-g50 text-g600 hover:bg-p50 hover:text-p700'
                }`}
              >
                {cat}
              </button>
            )
          })}
        </div>

        {/* Tiles */}
        {(() => {
          const visible = activeQuickCategory === 'All'
            ? QUICK_LINK_GROUPS
            : QUICK_LINK_GROUPS.filter(g => g.title === activeQuickCategory)
          const showLabels = activeQuickCategory === 'All'
          return (
            <div className={showLabels ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5' : ''}>
              {visible.map(group => (
                <div key={group.title} className="min-w-0">
                  {showLabels && (
                    <div className="text-[11px] font-semibold text-g400 uppercase tracking-widest mb-2.5">
                      {group.title}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {group.links.map(link => (
                      <a
                        key={link.name}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={link.name}
                        className="group w-14 h-14 bg-g50 hover:bg-p50 border border-g100 hover:border-p300 rounded-xl flex items-center justify-center transition shrink-0"
                      >
                        <img
                          src={link.icon}
                          alt=""
                          loading="lazy"
                          className="w-7 h-7 object-contain transition group-hover:scale-110"
                          onError={(e) => { e.currentTarget.style.opacity = '0.35' }}
                        />
                      </a>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )
        })()}
      </div>

      <div className="grid grid-cols-[1fr_340px] gap-6">
        <div className="flex flex-col gap-6">
          <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-semibold text-p900 flex items-center gap-2">
                <Kanban size={16} className="text-p400" /> Projects Overview
              </h2>
              <button onClick={() => navigate('/projects')} className="border-none bg-p50 text-p600 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer hover:bg-p100 transition">
                View all
              </button>
            </div>
            <div className="flex flex-col gap-3">
              {!loading && projects.length === 0 && (
                <div className="text-center py-6 text-sm text-g400">No projects yet. <button onClick={() => navigate('/projects')} className="text-p600 font-medium cursor-pointer hover:underline">Create one</button>.</div>
              )}
              {projects.map(p => {
                const pct = p.total > 0 ? Math.round(p.done / p.total * 100) : 0
                return (
                  <div key={p.id} onClick={() => navigate('/projects')} className="flex items-center gap-4 p-3.5 bg-g50 rounded-xl cursor-pointer hover:bg-p50 transition">
                    <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: p.color || '#6B2FCC' }} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-p900 mb-1.5">{p.name}</div>
                      <div className="bg-g200 rounded-lg h-[5px] overflow-hidden">
                        <div className="h-full rounded-lg transition-all" style={{ width: `${pct}%`, background: p.color || '#6B2FCC' }} />
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-semibold text-p900">{pct}%</div>
                      <div className="text-[11px] text-g400">{p.done}/{p.total} done</div>
                    </div>
                    <span className="text-[11px] font-medium bg-p100 text-p600 px-2.5 py-1 rounded-lg">{p.inprog} active</span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            {[
              { n: stats.team, label: 'Team Members', link: 'View org chart', onClick: () => navigate('/hr/org') },
              { n: stats.contacts, label: 'CRM Contacts', link: 'Open CRM', onClick: () => navigate('/crm') },
            ].map((s, i) => (
              <div key={i} onClick={s.onClick} className="bg-white border-[1.5px] border-g100 rounded-xl p-4 text-center cursor-pointer hover:border-p300 transition">
                <div className="text-3xl font-bold text-p900">{s.n}</div>
                <div className="text-xs text-g400 mt-0.5">{s.label}</div>
                <div className="text-[11px] text-p600 mt-1 font-medium flex items-center justify-center gap-1">
                  {s.link} <ArrowRight size={10} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-6 h-fit">
          <h2 className="text-base font-semibold text-p900 mb-5 flex items-center gap-2">
            <Clock size={16} className="text-p400" /> Recent Activity
          </h2>
          <div className="flex flex-col">
            {!loading && activities.length === 0 && (
              <div className="text-sm text-g400 py-6 text-center">
                <Bell size={24} className="text-g200 mx-auto mb-2" />
                No recent activity
              </div>
            )}
            {activities.map((a, i) => (
              <div key={a.id} className={`flex gap-3 py-3 ${i < activities.length - 1 ? 'border-b border-g100' : ''}`}>
                <div className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-[11px] font-semibold text-white" style={{ background: a.color }}>
                  {a.initials}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-p900 leading-snug">
                    <span className="font-semibold">{a.who}</span>{' '}
                    {a.action}{' '}
                    <span className="text-p600 font-medium">{a.target}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[11px] font-medium px-[7px] py-[1px] rounded-lg" style={{ color: a.color, background: a.color + '18' }}>
                      {a.section}
                    </span>
                    <span className="text-[11px] text-g400">{a.time}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
