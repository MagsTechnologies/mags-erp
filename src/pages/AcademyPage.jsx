import { GraduationCap, BookOpen, Video, Award, Users, FileText } from 'lucide-react'

const SECTIONS = [
  { icon: BookOpen, title: 'Training Library',   desc: 'Self-paced courses for every role on the team.' },
  { icon: Video,    title: 'Recorded Sessions',  desc: 'Past town halls, deep dives, and product walkthroughs.' },
  { icon: Award,    title: 'Certifications',     desc: 'Track required certifications and renewal dates.' },
  { icon: Users,    title: 'Onboarding',         desc: 'Day-one checklists and ramp-up paths for new hires.' },
  { icon: FileText, title: 'Playbooks',          desc: 'Step-by-step process docs, scripts, and SOPs.' },
]

export default function AcademyPage() {
  return (
    <main className="flex-1 p-10 overflow-auto">
      {/* Header */}
      <div className="mb-7">
        <h1 className="text-3xl font-bold text-p900 tracking-tight mb-1 flex items-center gap-2.5">
          <GraduationCap size={26} className="text-p400" /> Academy
        </h1>
        <p className="text-sm text-g600">Training, certifications, and resources for the team.</p>
      </div>

      {/* Hero banner */}
      <div className="bg-gradient-to-br from-p600 to-p800 rounded-2xl p-8 mb-7 relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-[180px] h-[180px] bg-white/[0.06] rounded-full" />
        <div className="absolute right-[80px] -bottom-[40px] w-28 h-28 bg-white/[0.04] rounded-full" />
        <div className="relative max-w-2xl">
          <div className="text-[11px] font-semibold text-white/60 uppercase tracking-widest mb-2">
            MAGS Academy
          </div>
          <h2 className="text-2xl font-bold text-white tracking-tight mb-2">
            Learn the playbook. Sharpen the craft.
          </h2>
          <p className="text-sm text-white/80 leading-relaxed">
            Internal training, role-specific onboarding paths, recorded sessions, and the SOPs you need to do
            your best work — all in one place.
          </p>
        </div>
      </div>

      {/* Section grid */}
      <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
        {SECTIONS.map(({ icon: Icon, title, desc }) => (
          <div key={title} className="bg-white border-[1.5px] border-g100 rounded-2xl p-5 hover:border-p300 hover:shadow-[0_4px_14px_-6px_rgba(123,63,184,0.25)] transition cursor-pointer">
            <div className="w-10 h-10 rounded-xl bg-p50 flex items-center justify-center mb-3">
              <Icon size={20} className="text-p600" />
            </div>
            <div className="text-base font-semibold text-p900 mb-1">{title}</div>
            <div className="text-sm text-g600 leading-relaxed">{desc}</div>
          </div>
        ))}
      </div>

      {/* Coming-soon footer */}
      <div className="mt-8 text-center text-xs text-g400">
        Academy is being built out — let the team know what training you'd like to see first.
      </div>
    </main>
  )
}
