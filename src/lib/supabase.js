import { createClient } from '@supabase/supabase-js'

const viteEnv = import.meta.env || {}
const supabaseUrl = viteEnv.VITE_SUPABASE_URL
const supabaseAnonKey = viteEnv.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      // Authentication is password-only; stale URL tokens must not replace a fresh session.
      auth: { detectSessionInUrl: false },
    })
  : null

export const dataMode = isSupabaseConfigured ? 'supabase' : 'local demo'
