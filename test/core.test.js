import assert from 'node:assert/strict'
import test from 'node:test'
import { requireRole } from '../api/_auth.js'
import { normalizeDocumentFields } from '../api/ai-document.js'
import { openAIChatOptions } from '../api/_openai.js'
import { resolvePeriod } from '../api/ai-query.js'
import { DEMO_ACCOUNTS } from '../scripts/seed-auth.mjs'
import { answerLocalOperationsQuestion } from '../src/lib/ai.js'
import { mergeExtractedDocumentFields } from '../src/lib/document.js'
import { addDateOnlyDays, isInstantInRange, isMytDateOverdue, mytDateAtTime, mytDateKey, mytDateRange, mytGreeting, mytPeriodRange } from '../src/lib/myt.js'
import { isFutureJwtError, isJwtAuthError, retryFutureJwt, retryJwtOperation } from '../src/lib/retry.js'
import { buildWorkflowAlerts } from '../src/lib/supervisor.js'
import { buildWhatsAppUrl, isValidPhone, normalizePhone } from '../src/lib/whatsapp.js'

const queryNow = new Date('2026-08-08T04:30:00.000Z')
const completedAt = new Date('2026-08-08T03:00:00.000Z')

const orders = [
  {
    id: 'ORDER2001',
    serviceType: 'Repair',
    assignedTechnician: 'Ali',
    status: 'Job Done',
    serviceRecord: { technicianName: 'Ali', finalAmount: 250, completedAt: completedAt.toISOString() },
  },
  {
    id: 'ORDER2002',
    serviceType: 'Cleaning',
    assignedTechnician: 'Bala',
    status: 'Reviewed',
    serviceRecord: { technicianName: 'Bala', finalAmount: 180, completedAt: completedAt.toISOString() },
  },
  {
    id: 'ORDER2003',
    serviceType: 'Gas Refill',
    assignedTechnician: 'Bala',
    status: 'Closed',
    serviceRecord: { technicianName: 'Bala', finalAmount: 220, completedAt: completedAt.toISOString() },
  },
  { id: 'ORDER2004', serviceType: 'Repair', assignedTechnician: null, status: 'New', serviceRecord: null },
]

test('normalizes Malaysian phone numbers for WhatsApp', () => {
  assert.equal(normalizePhone('012-345 6789'), '60123456789')
  assert.equal(normalizePhone('+60123456789'), '60123456789')
  assert.equal(isValidPhone('012 345 6789'), true)
  assert.equal(isValidPhone('123'), false)
})

test('creates an encoded WhatsApp deep link', () => {
  const url = buildWhatsAppUrl('0123456789', 'Job ORDER2001 is done')
  assert.match(url, /^https:\/\/wa\.me\/60123456789\?text=/)
  assert.match(url, /ORDER2001/)
})

test('retries only transient future-JWT query failures', async () => {
  let attempts = 0
  const delays = []
  const result = await retryFutureJwt(() => {
    attempts += 1
    return attempts < 3
      ? Promise.resolve({ error: { message: 'JWT issued in the future' } })
      : Promise.resolve({ data: 'ready', error: null })
  }, { baseDelayMs: 10, sleep: async (delay) => { delays.push(delay) } })

  assert.equal(isFutureJwtError({ message: 'JWT is not yet valid' }), true)
  assert.equal(result.data, 'ready')
  assert.equal(attempts, 3)
  assert.deepEqual(delays, [10, 20])

  attempts = 0
  await retryFutureJwt(async () => { attempts += 1; return { error: { message: 'permission denied' } } }, { sleep: async () => {} })
  assert.equal(attempts, 1)
})

test('refreshes an expired JWT once before retrying the operation', async () => {
  let attempts = 0
  let refreshes = 0
  const result = await retryJwtOperation(async () => {
    attempts += 1
    return attempts === 1
      ? { error: { code: 'PGRST301', message: 'JWT expired' } }
      : { data: 'loaded', error: null }
  }, {
    refresh: async () => { refreshes += 1; return { data: { session: {} }, error: null } },
    sleep: async () => {},
  })

  assert.equal(isJwtAuthError({ code: 'PGRST301', message: 'JWT expired' }), true)
  assert.equal(result.data, 'loaded')
  assert.equal(attempts, 2)
  assert.equal(refreshes, 1)
})

test('refreshes once when a future JWT remains invalid after bounded retries', async () => {
  let attempts = 0
  let refreshes = 0
  const result = await retryJwtOperation(async () => {
    attempts += 1
    return attempts === 1
      ? { error: { message: 'JWT issued in the future' } }
      : { data: 'loaded after refresh', error: null }
  }, {
    attempts: 1,
    refresh: async () => { refreshes += 1; return { error: null } },
    sleep: async () => {},
  })

  assert.equal(result.data, 'loaded after refresh')
  assert.equal(attempts, 2)
  assert.equal(refreshes, 1)
})

test('does not refresh the session for non-auth data errors', async () => {
  let refreshes = 0
  const result = await retryJwtOperation(async () => ({ error: { code: '42501', message: 'permission denied' } }), {
    refresh: async () => { refreshes += 1; return { error: null } },
    sleep: async () => {},
    shouldContinue: () => true,
  })

  assert.equal(isJwtAuthError(result.error), false)
  assert.equal(refreshes, 0)
})

test('normalizes phone and service address from document extraction', () => {
  assert.deepEqual(normalizeDocumentFields({
    customerName: ' Ahmad Faiz bin Rahman ',
    phoneNumber: '012 345 6789',
    serviceAddress: 'No. 25, Jalan Melur 3, Kajang, Selangor',
    serviceType: 'Aircond Cleaning',
    problemDescription: 'Water is leaking from the indoor unit.',
    quotedPrice: 'RM 1,800.00',
    scheduledDate: 'not-visible',
    confidence: 1.2,
  }), {
    customerName: 'Ahmad Faiz bin Rahman',
    phone: '012 345 6789',
    address: 'No. 25, Jalan Melur 3, Kajang, Selangor',
    serviceType: 'Aircond Cleaning',
    problemDescription: 'Water is leaking from the indoor unit.',
    quotedPrice: 1800,
    scheduledDate: null,
    confidence: 1,
  })
  assert.equal(normalizeDocumentFields({ confidence: null }).confidence, null)
})

test('merges extracted phone and address into the service order form', () => {
  const current = { customerName: '', phone: '', address: '', serviceType: 'Repair', quotedPrice: '', scheduledDate: '', problemDescription: '' }
  const merged = mergeExtractedDocumentFields(current, {
    customerName: 'Ahmad Faiz',
    phone: '012 345 6789',
    address: 'No. 25, Jalan Melur 3, Kajang',
    serviceType: 'Aircond Cleaning',
    quotedPrice: 180,
  }, ['Repair', 'Aircond Cleaning'])
  assert.equal(merged.phone, '012 345 6789')
  assert.equal(merged.address, 'No. 25, Jalan Melur 3, Kajang')
  assert.equal(merged.serviceType, 'Aircond Cleaning')
})

test('answers completed job count questions', () => {
  const answer = answerLocalOperationsQuestion('How many jobs were completed today?', orders, queryNow)
  assert.match(answer, /3 jobs were completed/)
})

test('answers technician revenue questions', () => {
  const answer = answerLocalOperationsQuestion('How much revenue did Bala generate this month?', orders, queryNow)
  assert.match(answer, /RM 400\.00/)
  assert.match(answer, /2 completed jobs/)
})

test('answers top performer questions without mistaking the word completed for a name', () => {
  const answer = answerLocalOperationsQuestion('Which technician completed the most jobs this week?', orders, queryNow)
  assert.match(answer, /Bala completed the most jobs/)
})

test('handles unknown technician names explicitly', () => {
  const answer = answerLocalOperationsQuestion('What jobs did technician Zain complete today?', orders, queryNow)
  assert.match(answer, /could not match "zain"/)
})

test('answers pending status questions', () => {
  const answer = answerLocalOperationsQuestion('How many pending jobs are there?', orders)
  assert.match(answer, /1 order currently match New \/ Assigned \/ In Progress/)
})

test('resolves MYT day and week boundaries independently of server timezone', () => {
  const now = new Date('2026-08-08T04:30:00.000Z')
  assert.deepEqual(resolvePeriod('today', now), {
    start: '2026-08-07T16:00:00.000Z',
    endExclusive: '2026-08-08T04:30:00.000Z',
    label: 'today (MYT)',
  })
  assert.deepEqual(resolvePeriod('last_week', now), {
    start: '2026-07-26T16:00:00.000Z',
    endExclusive: '2026-08-02T16:00:00.000Z',
    label: 'last week (MYT)',
  })
})

test('resolves MYT month boundaries across UTC dates', () => {
  const now = new Date('2026-08-08T04:30:00.000Z')
  assert.deepEqual(resolvePeriod('last_month', now), {
    start: '2026-06-30T16:00:00.000Z',
    endExclusive: '2026-07-31T16:00:00.000Z',
    label: 'last month (MYT)',
  })
})

test('maps UTC instants to the correct MYT calendar date', () => {
  assert.equal(mytDateKey('2026-08-07T15:59:59.999Z'), '2026-08-07')
  assert.equal(mytDateKey('2026-08-07T16:00:00.000Z'), '2026-08-08')
  assert.equal(mytDateAtTime('2026-08-08', 6, 30).toISOString(), '2026-08-07T22:30:00.000Z')
  assert.equal(addDateOnlyDays('2024-02-28', 1), '2024-02-29')
})

test('builds half-open MYT date ranges without midnight overlap', () => {
  const range = mytDateRange('2026-08-08')
  assert.equal(range.start.toISOString(), '2026-08-07T16:00:00.000Z')
  assert.equal(range.endExclusive.toISOString(), '2026-08-08T16:00:00.000Z')
  assert.equal(isInstantInRange('2026-08-07T16:00:00.000Z', range), true)
  assert.equal(isInstantInRange('2026-08-08T15:59:59.999Z', range), true)
  assert.equal(isInstantInRange('2026-08-08T16:00:00.000Z', range), false)
})

test('resolves current MYT week and month across the UTC date boundary', () => {
  const now = new Date('2026-08-01T16:30:00.000Z') // Sunday, 2 August in Malaysia.
  const week = mytPeriodRange('this_week', now)
  const month = mytPeriodRange('this_month', now)
  assert.equal(week.startIso, '2026-07-26T16:00:00.000Z')
  assert.equal(month.startIso, '2026-07-31T16:00:00.000Z')
  assert.equal(week.endExclusiveIso, now.toISOString())
  assert.equal(month.endExclusiveIso, now.toISOString())
})

test('uses MYT for greetings and end-of-day overdue checks', () => {
  assert.equal(mytGreeting('2026-08-07T22:00:00.000Z'), 'Good morning')
  assert.equal(mytGreeting('2026-08-08T05:00:00.000Z'), 'Good afternoon')
  assert.equal(mytGreeting('2026-08-08T12:00:00.000Z'), 'Good evening')
  assert.equal(isMytDateOverdue('2026-08-08', '2026-08-08T15:59:59.999Z'), false)
  assert.equal(isMytDateOverdue('2026-08-08', '2026-08-08T16:00:00.000Z'), true)
})

test('does not allow the mock AI bypass in production', async () => {
  const previousMock = process.env.ALLOW_MOCK_AI
  const previousNodeEnv = process.env.NODE_ENV
  process.env.ALLOW_MOCK_AI = 'true'
  process.env.NODE_ENV = 'production'
  let statusCode
  let payload
  const response = {
    status(code) { statusCode = code; return this },
    json(body) { payload = body; return this },
  }

  try {
    const access = await requireRole({ headers: {} }, response, ['manager'])
    assert.equal(access, null)
    assert.equal(statusCode, 401)
    assert.match(payload.error, /Authentication is required/)
  } finally {
    if (previousMock === undefined) delete process.env.ALLOW_MOCK_AI
    else process.env.ALLOW_MOCK_AI = previousMock
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = previousNodeEnv
  }
})

test('uses configured non-reasoning mode for GPT-5.6 chat requests', () => {
  const previousEffort = process.env.OPENAI_REASONING_EFFORT
  process.env.OPENAI_REASONING_EFFORT = 'none'
  try {
    assert.deepEqual(openAIChatOptions('gpt-5.6-luna', 0.1), { reasoning_effort: 'none' })
    assert.deepEqual(openAIChatOptions('gpt-4o-mini', 0.1), { temperature: 0.1 })
  } finally {
    if (previousEffort === undefined) delete process.env.OPENAI_REASONING_EFFORT
    else process.env.OPENAI_REASONING_EFFORT = previousEffort
  }
})

test('defines unique authenticated demo identities for every workspace', () => {
  assert.equal(DEMO_ACCOUNTS.length, 6)
  assert.equal(new Set(DEMO_ACCOUNTS.map((account) => account.email)).size, 6)
  assert.deepEqual(DEMO_ACCOUNTS.reduce((counts, account) => {
    counts[account.role] = (counts[account.role] || 0) + 1
    return counts
  }, {}), { admin: 1, manager: 1, technician: 4 })
  assert.deepEqual(DEMO_ACCOUNTS.filter((account) => account.role === 'technician').map((account) => account.technicianName), ['Ali', 'John', 'Bala', 'Yusoff'])
})

test('flags workflow anomalies before manager review', () => {
  const alerts = buildWorkflowAlerts([{
    id: 'ORDER2005',
    quotedPrice: 100,
    scheduledDate: '2020-01-01',
    status: 'Job Done',
    serviceRecord: { finalAmount: 180, workDone: '', files: [], payment: { amount: 40 } },
  }], new Date('2024-01-01T00:00:00Z'))
  assert.deepEqual(alerts.map((alert) => alert.id), ['ORDER2005-amount', 'ORDER2005-evidence', 'ORDER2005-payment', 'ORDER2005-work'])
})
