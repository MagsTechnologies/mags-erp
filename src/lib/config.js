export const isDemoMode = import.meta.env.VITE_DEMO_MODE === 'true'

export const DEMO_PASSWORDS = ['demo', 'mags2024']

export const STORAGE_BUCKET = import.meta.env.VITE_SUPABASE_STORAGE_BUCKET || 'files'
