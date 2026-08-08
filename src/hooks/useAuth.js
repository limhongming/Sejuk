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
    let acceptedUserId = null

    const applySession = async (nextSession, event = 'SESSION_CHANGED') => {
      if (!active) return
      const requestId = ++sessionRequest
      if (!nextSession) {
        acceptedUserId = null
        setSession(null)
        setProfile(null)
        setLoading(false)
        return
      }

      if (acceptedUserId === nextSession.user.id && ['SIGNED_IN', 'TOKEN_REFRESHED'].includes(event)) {
        setSession(nextSession)
        setLoading(false)
        return
      }

      setLoading(true)
      const profileResult = await retryFutureJwt(
        () => supabase.from('profiles').select('role, technician_id').eq('id', nextSession.user.id).maybeSingle(),
        { shouldContinue: () => active && requestId === sessionRequest },
      )
      if (active && requestId === sessionRequest) {
        if (!profileResult.error && profileResult.data) acceptedUserId = nextSession.user.id
        setProfile(profileResult.data || null)
        setSession(nextSession)
        setLoading(false)
      }
    }

    supabase.auth.getSession().then(({ data }) => applySession(data.session, 'INITIAL_SESSION'))
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      window.setTimeout(() => { void applySession(nextSession, event) }, 0)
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
