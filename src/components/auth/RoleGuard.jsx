import { useAuthStore } from '../../store/authStore'
import { Navigate } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'

// <RoleGuard roles={['admin']}>...</RoleGuard>
//   - allow: render children if profile.role is in `roles`
//   - deny:  render `fallback` (default: friendly 403 panel) OR redirect via `redirectTo`
//
// Designed to be UI-only. Backend RLS (Phase 1) is the real enforcement —
// this just hides controls from users who would see a permission error anyway.
export default function RoleGuard({ roles, children, fallback, redirectTo, silent }) {
  const profile = useAuthStore(s => s.profile)
  const loading = useAuthStore(s => s.loading)

  if (loading) return null
  const role = profile?.role || 'employee'
  const allowed = roles.includes(role)
  if (allowed) return children

  if (redirectTo) return <Navigate to={redirectTo} replace />
  if (silent)     return null
  if (fallback !== undefined) return fallback

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="bg-white border-[1.5px] border-g100 rounded-2xl p-10 max-w-md text-center">
        <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4">
          <ShieldAlert size={22} />
        </div>
        <h2 className="text-lg font-semibold text-p900 mb-1">Restricted</h2>
        <p className="text-sm text-g600">
          This area is available to <span className="font-medium text-p700">{roles.join(' / ')}</span> only.
          Your current role is <span className="font-medium">{role}</span>.
        </p>
      </div>
    </div>
  )
}

// Inline conditional: <Show when={['admin']}>...</Show>
export function Show({ when, children }) {
  const profile = useAuthStore(s => s.profile)
  if (!profile || !when.includes(profile.role)) return null
  return children
}
