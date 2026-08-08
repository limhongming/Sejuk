import { authenticatedJsonHeaders } from './api.js'
import { formatMytDateOnly, isMytDateOverdue } from './myt.js'

const completedStatuses = ['Job Done', 'Reviewed', 'Closed']
const viteEnv = import.meta.env || {}

export const buildWorkflowAlerts = (orders, now = new Date()) => orders.flatMap((order) => {
  const alerts = []
  const serviceRecord = order.serviceRecord
  const finalAmount = Number(serviceRecord?.finalAmount || 0)
  const quotedPrice = Number(order.quotedPrice || 0)

  if (completedStatuses.includes(order.status) && serviceRecord && finalAmount > quotedPrice * 1.25) {
    alerts.push({
      id: `${order.id}-amount`,
      orderId: order.id,
      severity: finalAmount > quotedPrice * 1.5 ? 'high' : 'medium',
      title: 'Final amount is higher than quoted',
      detail: `Final amount is RM ${finalAmount.toLocaleString()} against a RM ${quotedPrice.toLocaleString()} quote.`,
      action: 'Review extra charges before closing.',
    })
  }

  if (order.status === 'Job Done' && (!serviceRecord?.files || serviceRecord.files.length === 0)) {
    alerts.push({
      id: `${order.id}-evidence`,
      orderId: order.id,
      severity: 'high',
      title: 'Job done without service evidence',
      detail: 'No photo, video, or PDF was attached to the completion record.',
      action: 'Ask the technician to attach evidence.',
    })
  }

  if (serviceRecord?.payment && Number(serviceRecord.payment.amount || 0) < finalAmount) {
    alerts.push({
      id: `${order.id}-payment`,
      orderId: order.id,
      severity: 'medium',
      title: 'Payment is below final amount',
      detail: `Recorded payment is RM ${Number(serviceRecord.payment.amount || 0).toLocaleString()} for a RM ${finalAmount.toLocaleString()} job.`,
      action: 'Confirm the outstanding balance with Accounts.',
    })
  }

  if (!completedStatuses.includes(order.status) && isMytDateOverdue(order.scheduledDate, now)) {
    alerts.push({
      id: `${order.id}-overdue`,
      orderId: order.id,
      severity: 'medium',
      title: 'Scheduled visit is overdue',
      detail: `The scheduled date was ${formatDate(order.scheduledDate)} and the order is still ${order.status}.`,
      action: 'Reschedule or contact the assigned technician.',
    })
  }

  if (order.status === 'Job Done' && !serviceRecord?.workDone?.trim()) {
    alerts.push({
      id: `${order.id}-work`,
      orderId: order.id,
      severity: 'high',
      title: 'Completion record has no work summary',
      detail: 'The job is marked done but the work-done field is empty.',
      action: 'Return the job for clarification.',
    })
  }

  return alerts
})

export const getWorkflowAlerts = async (orders) => {
  const localAlerts = buildWorkflowAlerts(orders)
  if (viteEnv.VITE_ENABLE_AI_API !== 'true') return { alerts: localAlerts, source: 'rule-based supervisor' }

  try {
    const response = await fetch('/api/ai-supervisor', {
      method: 'POST',
      headers: await authenticatedJsonHeaders(),
      body: JSON.stringify({ orderIds: orders.map((order) => order.id) }),
    })
    if (response.ok) return { ...(await response.json()), source: 'AI workflow supervisor' }
  } catch {
    // Local rules remain available if the optional AI endpoint is unavailable.
  }
  return { alerts: localAlerts, source: 'rule-based fallback' }
}

const formatDate = (value) => formatMytDateOnly(value, { day: 'numeric', month: 'short' })
