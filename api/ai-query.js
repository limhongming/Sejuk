import { createClient } from '@supabase/supabase-js'
import { isDateOnly, mytDateKey, mytDateRange, mytPeriodRange } from '../src/lib/myt.js'
import { requireRole } from './_auth.js'
import { openAIChatOptions, openAIRequestError } from './_openai.js'

const supportedPeriods = ['today', 'yesterday', 'this_week', 'last_week', 'this_month', 'last_month']
const officialStatuses = ['New', 'Assigned', 'In Progress', 'Job Done', 'Reviewed', 'Closed']

const tools = [
  {
    type: 'function',
    function: {
      name: 'getJobsByTechnician',
      description: 'List completed jobs for one named technician during a supported period.',
      parameters: { type: 'object', properties: { technicianName: { type: 'string' }, period: { type: 'string', enum: supportedPeriods } }, required: ['technicianName', 'period'], additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getTopPerformer',
      description: 'Rank technicians by completed job count during a supported period.',
      parameters: { type: 'object', properties: { period: { type: 'string', enum: supportedPeriods } }, required: ['period'], additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getJobsCompletedOn',
      description: 'Count and list jobs completed on a specific MYT calendar date.',
      parameters: { type: 'object', properties: { date: { type: 'string', description: 'ISO date YYYY-MM-DD' } }, required: ['date'], additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getJobsByStatus',
      description: 'List orders matching an official workflow status. Use Pending for New, Assigned, and In Progress together.',
      parameters: { type: 'object', properties: { status: { type: 'string', enum: [...officialStatuses, 'Pending'] } }, required: ['status'], additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getRevenueByTechnician',
      description: 'Calculate final service revenue for a named technician during a supported period.',
      parameters: { type: 'object', properties: { technicianName: { type: 'string' }, period: { type: 'string', enum: supportedPeriods } }, required: ['technicianName', 'period'], additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getOverloadedTechnician',
      description: 'Compare completed job count per technician with the whole active team average.',
      parameters: { type: 'object', properties: { period: { type: 'string', enum: supportedPeriods } }, required: ['period'], additionalProperties: false },
    },
  },
]

export default async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'POST required' })
  const access = await requireRole(request, response, ['manager'])
  if (!access) return
  if (!process.env.OPENAI_API_KEY || !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return response.status(503).json({ error: 'AI service is not configured.' })

  const question = String(request.body?.question || '').trim()
  if (!question) return response.status(400).json({ error: 'question is required' })
  if (question.length > 500) return response.status(400).json({ error: 'question must be 500 characters or fewer' })

  const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
  try {
    const firstMessage = await callOpenAI([
      {
        role: 'system',
        content: `You are an operations query router. Current Malaysia date: ${currentMytDate()}. Call exactly one available tool only when the question matches its purpose. Use this_week when a period is omitted. For an unrelated, unsafe, or unsupported question, do not call a tool; reply OUT_OF_SCOPE. Never invent technician names, dates, records, or SQL.`,
      },
      { role: 'user', content: question },
    ], tools)
    const toolCall = firstMessage.tool_calls?.[0]
    if (!toolCall || !tools.some((tool) => tool.function.name === toolCall.function.name)) {
      return response.status(200).json({ answer: supportedAnswer, interpretation: 'Unsupported question.', rowCount: 0 })
    }

    const args = validateToolArgs(toolCall.function.name, safeJson(toolCall.function.arguments))
    if (!args) return response.status(400).json({ error: 'The interpreted query arguments were invalid.' })
    const result = await executeQuery(supabase, toolCall.function.name, args)
    const formatted = await callOpenAI([
      { role: 'system', content: 'Format only the supplied structured result. Never add records or facts. Be concise, include the interpreted date range, and say clearly when no matching records exist.' },
      { role: 'user', content: JSON.stringify({ question, result }) },
    ])

    return response.status(200).json({ answer: formatted.content || 'No answer was generated.', interpretation: result.interpretation, rowCount: result.rows?.length || 0 })
  } catch (error) {
    if (error?.code === 'PGRST205') {
      return response.status(503).json({ error: 'Supabase is connected but the operations schema is missing. Run supabase/schema.sql in the Supabase SQL Editor.' })
    }
    console.error('ai-query error', error)
    return response.status(500).json({ error: 'The controlled query could not be completed.' })
  }
}

const callOpenAI = async (messages, functionTools) => {
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini'
  const payload = { model, messages, ...openAIChatOptions(model, 0.1) }
  if (functionTools) {
    payload.tools = functionTools
    payload.tool_choice = 'auto'
  }
  const result = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify(payload),
  })
  if (!result.ok) throw await openAIRequestError(result)
  const json = await result.json()
  return json.choices?.[0]?.message || {}
}

const executeQuery = async (supabase, functionName, args) => {
  const period = resolvePeriod(args.period)
  if (functionName === 'getJobsByTechnician' || functionName === 'getRevenueByTechnician') {
    const { technician, validNames } = await resolveTechnician(supabase, args.technicianName)
    if (!technician) return { rows: [], interpretation: `No technician matched "${args.technicianName}". Valid technicians: ${validNames.join(', ')}.` }
    const rows = await completedRows(supabase, period, { technicianId: technician.id })
    if (functionName === 'getRevenueByTechnician') return { rows: [{ technician: technician.name, revenue: rows.reduce((sum, row) => sum + Number(row.final_amount || 0), 0), jobs: rows.length }], interpretation: `${technician.name}, ${period.label}` }
    return { rows: rows.map(toJobRow), interpretation: `${technician.name}, ${period.label}` }
  }
  if (functionName === 'getTopPerformer' || functionName === 'getOverloadedTechnician') {
    const [rows, techniciansResult] = await Promise.all([
      completedRows(supabase, period),
      supabase.from('technicians').select('name').eq('active', true).limit(100),
    ])
    if (techniciansResult.error) throw techniciansResult.error
    const grouped = Object.fromEntries((techniciansResult.data || []).map((technician) => [technician.name, { technician: technician.name, jobs: 0, revenue: 0 }]))
    rows.forEach((row) => {
      const name = row.technicians?.name || 'Unassigned'
      grouped[name] ||= { technician: name, jobs: 0, revenue: 0 }
      grouped[name].jobs += 1
      grouped[name].revenue += Number(row.final_amount || 0)
    })
    const ranked = Object.values(grouped).sort((a, b) => b.jobs - a.jobs || b.revenue - a.revenue)
    const average = ranked.length ? rows.length / ranked.length : 0
    return { rows: functionName === 'getTopPerformer' ? ranked.slice(0, 5) : ranked.map((row) => ({ ...row, average, overloaded: row.jobs >= average * 1.5 && row.jobs > 0 })), interpretation: period.label }
  }
  if (functionName === 'getJobsCompletedOn') {
    const rows = await completedRows(supabase, specificDateRange(args.date))
    return { rows: rows.map(toJobRow), interpretation: `${args.date} (MYT)` }
  }
  if (functionName === 'getJobsByStatus') {
    const statuses = args.status === 'Pending' ? ['New', 'Assigned', 'In Progress'] : [args.status]
    const { data, error } = await supabase.from('orders').select('id, customer_name, service_type, status, assigned_technician_id').in('status', statuses).limit(100)
    if (error) throw error
    return { rows: data || [], interpretation: `status = ${statuses.join(' / ')}` }
  }
  return { rows: [], interpretation: 'Unsupported query.' }
}

const resolveTechnician = async (supabase, name) => {
  const { data, error } = await supabase.from('technicians').select('id, name').eq('active', true).limit(100)
  if (error) throw error
  const normalized = String(name || '').trim().toLowerCase()
  const exact = (data || []).find((technician) => technician.name.toLowerCase() === normalized)
  const partial = (data || []).filter((technician) => technician.name.toLowerCase().includes(normalized))
  return { technician: exact || (partial.length === 1 ? partial[0] : null), validNames: (data || []).map((technician) => technician.name) }
}

const completedRows = async (supabase, period, filter = {}) => {
  let query = supabase.from('service_records').select('order_id, final_amount, completed_at, technician_id, orders(id, customer_name, service_type), technicians(name)').gte('completed_at', period.start).lt('completed_at', period.endExclusive).limit(500)
  if (filter.technicianId) query = query.eq('technician_id', filter.technicianId)
  const { data, error } = await query
  if (error) throw error
  return data || []
}

const toJobRow = (row) => ({ orderId: row.orders?.id || row.order_id, customer: row.orders?.customer_name, service: row.orders?.service_type, technician: row.technicians?.name, finalAmount: row.final_amount, completedAt: row.completed_at })

export const resolvePeriod = (period = 'this_week', now = new Date()) => {
  const range = mytPeriodRange(period, now)
  return { start: range.startIso, endExclusive: range.endExclusiveIso, label: `${period.replace('_', ' ')} (MYT)` }
}

const specificDateRange = (date) => {
  const range = mytDateRange(date)
  return { start: range.start.toISOString(), endExclusive: range.endExclusive.toISOString(), label: `${date} (MYT)` }
}

const validateToolArgs = (name, args) => {
  if (['getJobsByTechnician', 'getRevenueByTechnician'].includes(name)) {
    if (typeof args.technicianName !== 'string' || !args.technicianName.trim() || !supportedPeriods.includes(args.period)) return null
  } else if (['getTopPerformer', 'getOverloadedTechnician'].includes(name)) {
    if (!supportedPeriods.includes(args.period)) return null
  } else if (name === 'getJobsCompletedOn') {
    if (!validIsoDate(args.date)) return null
  } else if (name === 'getJobsByStatus') {
    if (![...officialStatuses, 'Pending'].includes(args.status)) return null
  } else return null
  return args
}

const currentMytDate = () => mytDateKey()
const validIsoDate = (value) => isDateOnly(value)
const safeJson = (value) => { try { return JSON.parse(value || '{}') } catch { return {} } }
const supportedAnswer = 'I can answer questions about completed jobs, top performers, date counts, pending or official statuses, technician revenue, and workload signals. Try one of the example questions.'
