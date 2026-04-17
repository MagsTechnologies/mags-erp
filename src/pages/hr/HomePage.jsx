import { useAuthStore } from '../../store/authStore'

const QUOTES = [
  { text: "The brain is a wonderful organ. It starts working the moment you get up in the morning and does not stop until you get into the office.", author: "Robert Frost" },
  { text: "Hard work never killed anyone, but why take the chance?", author: "Edgar Bergen" },
  { text: "I always arrive late at the office, but I make up for it by leaving early.", author: "Charles Lamb" },
  { text: "Doing nothing is very hard to do. You never know when you're finished.", author: "Leslie Nielsen" },
  { text: "By working faithfully eight hours a day you may eventually get to be boss and work twelve hours a day.", author: "Robert Frost" },
  { text: "The first five days after the weekend are always the hardest.", author: "Anonymous" },
]

export default function HomePage() {
  const profile = useAuthStore(s => s.profile)
  const now = new Date()
  const firstName = (profile?.name || 'there').split(' ')[0]
  const timeOfDay = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening'
  const dateStr = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const quote = QUOTES[(now.getDay() + now.getDate()) % QUOTES.length]

  return (
    <div className="max-w-[1100px]">
      <div className="mb-7">
        <h1 className="text-3xl font-bold text-p900 tracking-tight mb-1">{timeOfDay}, {firstName}!</h1>
        <p className="text-sm text-g600">{dateStr}</p>
      </div>

      {/* Quote */}
      <div className="bg-gradient-to-br from-p600 to-p800 rounded-2xl p-6 mb-7 relative overflow-hidden">
        <div className="absolute -right-5 -top-5 w-30 h-30 bg-white/5 rounded-full" />
        <div className="absolute right-15 -bottom-7 w-20 h-20 bg-white/4 rounded-full" />
        <div className="text-xs font-semibold text-white/60 uppercase tracking-widest mb-3">Quote of the Day</div>
        <p className="text-lg text-white font-normal leading-relaxed italic max-w-[700px] relative z-10">"{quote.text}"</p>
        <p className="mt-3 text-sm text-white/70 font-medium">-- {quote.author}</p>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-3 gap-3.5 mb-7">
        {[
          { n: '15', label: 'Team Members', link: 'View org chart' },
          { n: '4', label: 'CRM Contacts', link: 'Open CRM' },
          { n: '18', label: 'Documents', link: 'Open Sharely' },
        ].map((s, i) => (
          <div key={i} className="bg-white border-[1.5px] border-g100 rounded-xl p-4 text-center cursor-pointer hover:border-p300 transition">
            <div className="text-3xl font-bold text-p900">{s.n}</div>
            <div className="text-xs text-g400 mt-0.5">{s.label}</div>
            <div className="text-xs text-p600 mt-1 font-medium">{s.link} &rarr;</div>
          </div>
        ))}
      </div>
    </div>
  )
}
