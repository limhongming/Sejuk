import { supabase } from './supabase.js'

export const authenticatedJsonHeaders = async () => {
  const headers = { 'Content-Type': 'application/json' }
  if (!supabase) return headers
  const { data } = await supabase.auth.getSession()
  if (data.session?.access_token) headers.Authorization = `Bearer ${data.session.access_token}`
  return headers
}
