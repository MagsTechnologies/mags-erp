import { create } from 'zustand'
import { supabase } from '../lib/supabase'

let _channel = null

export const useNotificationStore = create((set, get) => ({
  items: [],
  loading: false,
  loaded: false,
  unread: 0,

  // Fetch the most recent N notifications for the current employee.
  fetch: async (employeeId, limit = 50) => {
    if (!employeeId) return
    set({ loading: true })
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('id, type, title, message, link, is_read, created_at')
        .eq('recipient_id', employeeId)
        .order('created_at', { ascending: false })
        .limit(limit)
      if (error) throw error
      const items = data || []
      set({
        items,
        unread: items.filter(n => !n.is_read).length,
        loaded: true,
      })
    } catch (e) {
      console.warn('notifications fetch failed', e.message)
      set({ items: [], unread: 0, loaded: true })
    } finally {
      set({ loading: false })
    }
  },

  // Subscribe to realtime INSERT events for this employee. Idempotent.
  subscribe: (employeeId) => {
    if (!employeeId) return
    if (_channel) {
      try { supabase.removeChannel(_channel) } catch {}
      _channel = null
    }
    _channel = supabase
      .channel(`notif-${employeeId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${employeeId}`,
        },
        (payload) => {
          const n = payload.new
          set(state => ({
            items: [
              {
                id: n.id, type: n.type, title: n.title, message: n.message,
                link: n.link, is_read: n.is_read, created_at: n.created_at,
              },
              ...state.items,
            ].slice(0, 100),
            unread: state.unread + (n.is_read ? 0 : 1),
          }))
        }
      )
      .subscribe()
  },

  unsubscribe: () => {
    if (_channel) {
      try { supabase.removeChannel(_channel) } catch {}
      _channel = null
    }
  },

  markRead: async (id) => {
    set(state => ({
      items: state.items.map(n => n.id === id ? { ...n, is_read: true } : n),
      unread: Math.max(0, state.unread - 1),
    }))
    try {
      await supabase.from('notifications').update({ is_read: true }).eq('id', id)
    } catch (e) { console.warn('markRead failed', e.message) }
  },

  markAllRead: async (employeeId) => {
    if (!employeeId) return
    set(state => ({
      items: state.items.map(n => ({ ...n, is_read: true })),
      unread: 0,
    }))
    try {
      await supabase.from('notifications').update({ is_read: true })
        .eq('recipient_id', employeeId).eq('is_read', false)
    } catch (e) { console.warn('markAllRead failed', e.message) }
  },

  remove: async (id) => {
    const n = get().items.find(x => x.id === id)
    set(state => ({
      items: state.items.filter(x => x.id !== id),
      unread: state.unread - (n && !n.is_read ? 1 : 0),
    }))
    try {
      await supabase.from('notifications').delete().eq('id', id)
    } catch (e) { console.warn('remove failed', e.message) }
  },

  clear: () => set({ items: [], unread: 0, loaded: false }),
}))
