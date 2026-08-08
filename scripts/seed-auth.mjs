import { randomBytes } from 'node:crypto'
import { chmodSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { createClient } from '@supabase/supabase-js'

export const DEMO_ACCOUNTS = [
  { email: 'admin@sejuk.local', role: 'admin', technicianName: null },
  { email: 'manager@sejuk.local', role: 'manager', technicianName: null },
  { email: 'ali@sejuk.local', role: 'technician', technicianName: 'Ali' },
  { email: 'john@sejuk.local', role: 'technician', technicianName: 'John' },
  { email: 'bala@sejuk.local', role: 'technician', technicianName: 'Bala' },
  { email: 'yusoff@sejuk.local', role: 'technician', technicianName: 'Yusoff' },
]

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const envFile = resolve(projectRoot, '.env.local')

const requireValue = (name) => {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`${name} is required in .env.local.`)
  return value
}

const ensureDemoPassword = () => {
  const configured = process.env.DEMO_AUTH_PASSWORD?.trim()
  if (configured) {
    if (configured.length < 12) throw new Error('DEMO_AUTH_PASSWORD must contain at least 12 characters.')
    return configured
  }

  const generated = `${randomBytes(18).toString('base64url')}!Aa1`
  const currentEnv = readFileSync(envFile, 'utf8')
  const passwordLine = `DEMO_AUTH_PASSWORD=${generated}`
  const nextEnv = /^DEMO_AUTH_PASSWORD=.*$/m.test(currentEnv)
    ? currentEnv.replace(/^DEMO_AUTH_PASSWORD=.*$/m, passwordLine)
    : `${currentEnv.trimEnd()}\n\n${passwordLine}\n`
  writeFileSync(envFile, nextEnv, 'utf8')
  chmodSync(envFile, 0o600)
  console.log('Generated the shared demo password and stored it in .env.local.')
  return generated
}

const listAllUsers = async (supabase) => {
  const users = []
  const perPage = 1000
  for (let page = 1; ; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage })
    if (error) throw error
    users.push(...data.users)
    if (data.users.length < perPage) return users
  }
}

const main = async () => {
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production') {
    throw new Error('Demo Auth seeding is disabled in production.')
  }

  const supabaseUrl = requireValue('SUPABASE_URL')
  const serviceKey = requireValue('SUPABASE_SERVICE_ROLE_KEY')
  const password = ensureDemoPassword()
  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const [techniciansResult, profilesResult] = await Promise.all([
    supabase.from('technicians').select('id, name, branch, auth_user_id').eq('active', true),
    supabase.from('profiles').select('id').limit(1),
  ])
  if (techniciansResult.error) throw new Error(`Could not load technicians: ${techniciansResult.error.message}. Run schema.sql, seed.sql, and rls.sql first.`)
  if (profilesResult.error) throw new Error(`Could not access profiles: ${profilesResult.error.message}. Run rls.sql first.`)

  const techniciansByName = Object.fromEntries((techniciansResult.data || []).map((technician) => [technician.name.toLowerCase(), technician]))
  const missingTechnicians = DEMO_ACCOUNTS.filter((account) => account.technicianName && !techniciansByName[account.technicianName.toLowerCase()])
  if (missingTechnicians.length) throw new Error(`Missing seeded technicians: ${missingTechnicians.map((account) => account.technicianName).join(', ')}.`)

  const existingUsers = await listAllUsers(supabase)
  const usersByEmail = new Map(existingUsers.map((user) => [user.email?.toLowerCase(), user]))

  for (const account of DEMO_ACCOUNTS) {
    const existing = usersByEmail.get(account.email)
    const attributes = {
      password,
      app_metadata: { ...(existing?.app_metadata || {}), role: account.role },
    }
    const authResult = existing
      ? await supabase.auth.admin.updateUserById(existing.id, attributes)
      : await supabase.auth.admin.createUser({ email: account.email, email_confirm: true, ...attributes })
    if (authResult.error || !authResult.data.user) throw authResult.error || new Error(`Could not provision ${account.email}.`)

    const user = authResult.data.user
    const technician = account.technicianName ? techniciansByName[account.technicianName.toLowerCase()] : null
    const { error: profileError } = await supabase.from('profiles').upsert({
      id: user.id,
      role: account.role,
      technician_id: technician?.id || null,
      branch: technician?.branch || null,
    }, { onConflict: 'id' })
    if (profileError) throw new Error(`Could not map ${account.email}: ${profileError.message}`)

    if (technician) {
      const { error: technicianError } = await supabase.from('technicians').update({ auth_user_id: user.id }).eq('id', technician.id)
      if (technicianError) throw new Error(`Could not link ${account.email}: ${technicianError.message}`)
    }

    console.log(`${existing ? 'Updated' : 'Created'} ${account.email} (${account.role}${technician ? ` / ${technician.name}` : ''})`)
  }

  console.log(`Provisioned ${DEMO_ACCOUNTS.length} authenticated demo accounts.`)
  console.log('The shared password remains only in DEMO_AUTH_PASSWORD inside .env.local.')
}

const isDirectRun = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirectRun) {
  main().catch((error) => {
    console.error(`Auth seed failed: ${error.message}`)
    process.exitCode = 1
  })
}
