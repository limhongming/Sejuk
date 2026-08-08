import { createClient } from '@supabase/supabase-js'

export const requireRole = async (request, response, allowedRoles) => {
  const isProduction = process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production'
  if (process.env.ALLOW_MOCK_AI === 'true' && !isProduction) {
    return { user: { id: 'local-demo' }, role: allowedRoles[0] }
  }

  const authorization = request.headers?.authorization || request.headers?.Authorization || ''
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
  if (!token) {
    response.status(401).json({ error: 'Authentication is required for this AI feature.' })
    return null
  }
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    response.status(503).json({ error: 'Supabase authentication is not configured.' })
    return null
  }

  const authClient = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await authClient.auth.getUser(token)
  if (error || !data.user) {
    response.status(401).json({ error: 'The session is invalid or expired.' })
    return null
  }

  const role = data.user.app_metadata?.role
  if (!allowedRoles.includes(role)) {
    response.status(403).json({ error: `This AI feature requires one of these roles: ${allowedRoles.join(', ')}.` })
    return null
  }
  return { user: data.user, role }
}
