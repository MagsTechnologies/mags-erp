import { create } from 'zustand'
import { supabase } from '../lib/supabase'

export const useAuthStore = create((set, get) => ({
  user: null,
  profile: null,
  loading: true,

  initialize: async () => {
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
        set({
          profile: {
            ...data,
            name: `${data.first_name || ''} ${data.last_name || ''}`.trim() || data.email,
          },
        })
      } else {
        set({ profile: null })
      }
    } catch {
      set({ profile: null })
    }
  },

  signIn: async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    set({ user: data.user, loading: false })
    await get().fetchProfile(data.user.id)
    return data
  },

  signOut: async () => {
    try { await supabase.auth.signOut() } catch {}
    set({ user: null, profile: null })
  },

  getInitials: () => {
    const p = get().profile
    if (!p) return 'U'
    const name = p.name || (p.first_name && p.last_name ? `${p.first_name} ${p.last_name}` : '') || p.email || ''
    return name.split(' ').slice(0, 2).map(w => (w[0] || '').toUpperCase()).join('') || 'U'
  },

  // Role / identity helpers — read straight from the loaded profile.
  getRole:        () => get().profile?.role || 'employee',
  getEmployeeId:  () => get().profile?.id || null,
  isAdmin:        () => get().profile?.role === 'admin',
  isManager:      () => ['admin','manager'].includes(get().profile?.role),
  hasRole:        (...roles) => roles.includes(get().profile?.role),
}))
