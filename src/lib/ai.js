import { authenticatedJsonHeaders } from './api.js'
import { isInstantInRange, mytPeriodRange } from './myt.js'

const viteEnv = import.meta.env || {}

export const dateRangeForQuestion = (question, now = new Date()) => {
  const lower = question.toLowerCase()
  if (lower.includes('last week')) return mytPeriodRange('last_week', now)
  if (lower.includes('yesterday')) return mytPeriodRange('yesterday', now)
  if (lower.includes('last month')) return mytPeriodRange('last_month', now)
  if (lower.includes('this month')) return mytPeriodRange('this_month', now)
  if (lower.includes('today')) return mytPeriodRange('today', now)
  return mytPeriodRange('this_week', now)
}

const completedOrders = (orders) => orders.filter((order) => order.serviceRecord && ['Job Done', 'Reviewed', 'Closed'].includes(order.status))
const matchesRange = (order, range) => isInstantInRange(order.serviceRecord.completedAt, range)

const techniciansIn = (orders) => [...new Set(orders.flatMap((order) => [order.assignedTechnician, order.serviceRecord?.technicianName]).filter(Boolean))]

const findTechnician = (question, orders) => {
  const lower = question.toLowerCase()
  return techniciansIn(orders).find((name) => lower.includes(name.toLowerCase())) || null
}

const requestedTechnicianName = (question) => {
  const candidate = question.match(/(?:technician|tech|by)\s+([a-z]+)/i)?.[1]?.toLowerCase()
  return candidate && !['completed', 'did', 'might', 'has', 'is', 'are', 'date', 'this', 'last'].includes(candidate) ? candidate : null
}

const statusFromQuestion = (question) => {
  const lower = question.toLowerCase()
  if (lower.includes('pending')) return ['New', 'Assigned', 'In Progress']
  if (lower.includes('in progress')) return ['In Progress']
  if (lower.includes('assigned')) return ['Assigned']
  if (lower.includes('job done') || lower.includes('completed')) return ['Job Done', 'Reviewed', 'Closed']
  if (lower.includes('reviewed')) return ['Reviewed']
  if (lower.includes('closed')) return ['Closed']
  return null
}

const money = (value) => `RM ${Number(value || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const answerLocalOperationsQuestion = (question, orders, now = new Date()) => {
  const lower = question.toLowerCase()
  const range = dateRangeForQuestion(question, now)
  const complete = completedOrders(orders).filter((order) => matchesRange(order, range))
  const technician = findTechnician(question, orders)
  const requestedName = requestedTechnicianName(question)

  if (requestedName && !technician) {
    return `I could not match "${requestedName}" to a technician. Available technicians: ${techniciansIn(orders).join(', ')}.`
  }

  if (lower.includes('most') || lower.includes('top') || lower.includes('overloaded') || lower.includes('busiest')) {
    const counts = complete.reduce((result, order) => {
      const name = order.serviceRecord.technicianName
      result[name] ||= { jobs: 0, revenue: 0 }
      result[name].jobs += 1
      result[name].revenue += Number(order.serviceRecord.finalAmount || 0)
      return result
    }, {})
    const ranked = Object.entries(counts).sort((a, b) => b[1].jobs - a[1].jobs || b[1].revenue - a[1].revenue)
    if (!ranked.length) return `No completed jobs were found for ${range.label}.`
    const average = complete.length / ranked.length
    const [name, result] = ranked[0]
    return `${name} completed the most jobs for ${range.label}: ${result.jobs} job${result.jobs === 1 ? '' : 's'}. The team average is ${average.toFixed(1)}.${lower.includes('overloaded') ? ` ${result.jobs > average * 1.5 ? 'This is above the workload alert threshold.' : 'This is not above the workload alert threshold.'}` : ''}`
  }

  if (lower.includes('revenue') || lower.includes('amount') || lower.includes('generated') || lower.includes('collected')) {
    const scoped = technician ? complete.filter((order) => order.serviceRecord.technicianName === technician) : complete
    const total = scoped.reduce((sum, order) => sum + Number(order.serviceRecord.finalAmount || 0), 0)
    return `${technician || 'The team'} recorded ${money(total)} across ${scoped.length} completed job${scoped.length === 1 ? '' : 's'} for ${range.label}.`
  }

  const statuses = statusFromQuestion(question)
  if (statuses && !lower.includes('completed') && (lower.includes('status') || lower.includes('pending') || lower.includes('assigned') || lower.includes('reviewed') || lower.includes('closed'))) {
    const matching = orders.filter((order) => statuses.includes(order.status))
    return `${matching.length} order${matching.length === 1 ? '' : 's'} currently match ${statuses.join(' / ')}.`
  }

  if (lower.includes('how many') || lower.includes('count')) {
    return `${complete.length} job${complete.length === 1 ? '' : 's'} were completed for ${range.label}.`
  }

  if (technician) {
    const jobs = complete.filter((order) => order.serviceRecord.technicianName === technician)
    if (!jobs.length) return `${technician} completed no jobs for ${range.label}.`
    const list = jobs.map((order) => `${order.id} - ${order.serviceType}`).join('\n')
    return `${technician} completed ${jobs.length} job${jobs.length === 1 ? '' : 's'} for ${range.label}:\n${list}`
  }

  return 'I can answer questions about completed jobs, top performers, jobs completed by date, status counts, technician revenue, and workload signals. Try: "Which technician completed the most jobs this week?"'
}

export const askOperationsAssistant = async (question, orders) => {
  if (!question.trim()) return { answer: 'Ask me about jobs, technicians, revenue, or workload.', source: 'demo' }

  if (viteEnv.VITE_ENABLE_AI_API === 'true') {
    try {
      const response = await fetch('/api/ai-query', { method: 'POST', headers: await authenticatedJsonHeaders(), body: JSON.stringify({ question }) })
      if (response.ok) return { ...(await response.json()), source: 'controlled query API' }
      const error = await response.json().catch(() => ({}))
      return { answer: answerLocalOperationsQuestion(question, orders), source: `controlled demo fallback (${error.error || `API ${response.status}`})` }
    } catch {
      return { answer: answerLocalOperationsQuestion(question, orders), source: 'controlled demo fallback (API unavailable)' }
    }
  }

  await new Promise((resolve) => setTimeout(resolve, 250))
  return { answer: answerLocalOperationsQuestion(question, orders), source: 'controlled demo query' }
}

export const AI_EXAMPLES = [
  'What jobs did technician Ali complete last week?',
  'Which technician completed the most jobs this week?',
  'How many jobs were completed today?',
  'How much revenue did Bala generate this month?',
  'Who might be overloaded this week?',
]
