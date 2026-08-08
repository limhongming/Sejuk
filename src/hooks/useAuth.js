import { useEffect, useState } from 'react'
import { retryFutureJwt } from '../lib/retry'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

const authEnabled = import.meta.env.VITE_REQUIRE_AUTH === 'true' && isSupabaseConfigured

export const useAuth = () => {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(authEnabled)

  useEffect(() => {
    if (!authEnabled || !supabase) return undefined
    let active = true
    let sessionRequest = 0

    const applySession = async (nextSession) => {
      if (!active) return
      const requestId = ++sessionRequest
      setSession(nextSession)
      if (!nextSession) {
        setProfile(null)
        setLoading(false)
        return
      }

      setLoading(true)
      const { data } = await retryFutureJwt(
        () => supabase.from('profiles').select('role, technician_id').eq('id', nextSession.user.id).maybeSingle(),
        { shouldContinue: () => active && requestId === sessionRequest },
      )
      if (active && requestId === sessionRequest) {
        setProfile(data || null)
        setLoading(false)
      }
    }

    supabase.auth.getSession().then(({ data }) => applySession(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      window.setTimeout(() => { void applySession(nextSession) }, 0)
    })
    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  const signIn = async (email, password) => {
    if (!supabase) return { error: new Error('Supabase is not configured.') }
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error }
  }

  const signOut = async () => {
    if (!supabase) return { error: new Error('Supabase is not configured.') }
    const { error } = await supabase.auth.signOut()
    return { error }
  }

  return { enabled: authEnabled, session, profile, loading, signIn, signOut }
}
