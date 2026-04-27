import { useLocation } from 'react-router-dom'
import { Wrench } from 'lucide-react'

export default function PlaceholderPage({ title }) {
  const location = useLocation()
  const name = title || location.pathname.split('/').filter(Boolean).map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' > ')

  return (
    <div className="flex-1 flex items-center justify-center p-10">
      <div className="text-center">
        <Wrench size={56} className="mx-auto mb-4 text-g200" />
        <h2 className="text-xl font-semibold text-p900 mb-2">{name}</h2>
        <p className="text-sm text-g400">This module is being converted from the HTML prototype.</p>
        <p className="text-xs text-g400 mt-1">Connect Supabase to enable full functionality.</p>
      </div>
    </div>
  )
}
