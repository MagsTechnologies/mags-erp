import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import { isDemoMode, DEMO_PASSWORDS } from '../lib/config'

export const useAuthStore = create((set, get) => ({
  user: null,
  profile: null,
  loading: true,
  demoMode: false,

  initialize: async () => {
    if (isDemoMode) {
      try {
        const saved = localStorage.getItem('mags_demo')
        if (saved) {
          const parsed = JSON.parse(saved)
          set({ user: parsed.user, profile: parsed.profile, demoMode: true, loading: false })
          return
        }
      } catch {}
    }

    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.user) {
        set({ user: session.user })
        await get().fetchProfile(session.user.id)
      }
    } catch (e) {
      console.warn('Supabase not reachable')
    }

    set({ loading: false })

    try {
      supabase.auth.onAuthStateChange(async (_event, session) => {
        if (get().demoMode) return
        if (session?.user) {
          set({ user: session.user })
          await get().fetchProfile(session.user.id)
        } else {
          set({ user: null, profile: null })
        }
      })
    } catch {}
  },

  fetchProfile: async (userId) => {
    try {
      const { data } = await supabase
        .from('employees')
        .select('*')
        .eq('user_id', userId)
        .single()
      if (data) {
        set({ profile: { ...data, name: `${data.first_name || ''} ${data.last_name || ''}`.trim() || data.email } })
      } else {
        set({ profile: null })
      }
    } catch {
      set({ profile: null })
    }
  },

  signIn: async (email, password) => {
    if (isDemoMode && DEMO_PASSWORDS.includes(password)) {
      const firstName = email.split('@')[0].replace(/[._-]/g, ' ')
      const name = firstName.charAt(0).toUpperCase() + firstName.slice(1)
      const demoUser = { id: 'demo-user', email }
      const demoProfile = { id: 'demo', name, email, job_title: 'Demo', first_name: name.split(' ')[0], last_name: '' }
      localStorage.setItem('mags_demo', JSON.stringify({ user: demoUser, profile: demoProfile }))
      set({ user: demoUser, profile: demoProfile, demoMode: true, loading: false })
      return { user: demoUser }
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    set({ user: data.user, loading: false })
    await get().fetchProfile(data.user.id)
    return data
  },

  signOut: async () => {
    try { localStorage.removeItem('mags_demo') } catch {}
    try { await supabase.auth.signOut() } catch {}
    set({ user: null, profile: null, demoMode: false })
  },

  getInitials: () => {
    const p = get().profile
    if (!p) return 'U'
    const name = p.name || (p.first_name && p.last_name ? `${p.first_name} ${p.last_name}` : '') || p.email || ''
    return name.split(' ').slice(0, 2).map(w => (w[0] || '').toUpperCase()).join('') || 'U'
  },
}))
