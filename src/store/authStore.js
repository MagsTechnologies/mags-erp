import { create } from 'zustand'
import { supabase } from '../lib/supabase'

const DEMO_PROFILE = {
  id: 'demo',
  name: 'Rami Salihieh',
  email: 'rami@mags-group.com',
  role: 'Chief Executive Officer',
  department: 'Executive',
  initials: 'RS',
}

export const useAuthStore = create((set, get) => ({
  user: null,
  profile: null,
  loading: true,
  demoMode: false,

  initialize: async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.user) {
        set({ user: session.user })
        await get().fetchProfile(session.user.id)
      }
    } catch (e) {
      console.warn('Supabase not connected, demo mode available')
    }
    set({ loading: false })

    try {
      supabase.auth.onAuthStateChange(async (event, session) => {
        if (session?.user) {
          set({ user: session.user })
          await get().fetchProfile(session.user.id)
        } else {
          set({ user: null, profile: null, demoMode: false })
        }
      })
    } catch (e) {}
  },

  fetchProfile: async (userId) => {
    try {
      const { data } = await supabase
        .from('employees')
        .select('*')
        .eq('user_id', userId)
        .single()
      if (data) set({ profile: data })
      else set({ profile: DEMO_PROFILE })
    } catch (e) {
      set({ profile: DEMO_PROFILE })
    }
  },

  signIn: async (email, password) => {
    // Try Supabase auth first
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (!error) return data
    } catch (e) {}

    // Demo mode fallback: any email with password "demo" or "mags2024"
    if (password === 'demo' || password === 'mags2024') {
      const demoUser = { id: 'demo-user', email }
      set({ user: demoUser, profile: { ...DEMO_PROFILE, email }, demoMode: true })
      return { user: demoUser }
    }

    throw new Error('Invalid credentials. Use password "demo" for demo mode.')
  },

  signOut: async () => {
    try { await supabase.auth.signOut() } catch (e) {}
    set({ user: null, profile: null, demoMode: false })
  },

  getInitials: () => {
    const p = get().profile
    if (!p) return 'U'
    return (p.name || '').split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'U'
  }
}))
