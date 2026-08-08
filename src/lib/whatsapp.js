import { formatMytDateOnly, formatMytInstant } from './myt.js'

export const normalizePhone = (value = '') => {
  const digits = String(value).replace(/\D/g, '')
  if (digits.startsWith('60')) return digits
  if (digits.startsWith('0')) return `60${digits.slice(1)}`
  return digits
}

export const isValidPhone = (value = '') => {
  const normalized = normalizePhone(value)
  return normalized.length >= 10 && normalized.length <= 15
}

export const buildWhatsAppUrl = (phone, message) => {
  const normalized = normalizePhone(phone)
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`
}

export const assignmentMessage = (order) =>
  `Hi ${order.assignedTechnician}, new job ${order.id} for ${order.customerName}. ${order.serviceType} at ${order.address}. Scheduled for ${formatShortDate(order.scheduledDate)}.`

export const completionMessage = (order) =>
  `Hi ${order.customerName},\nJob ${order.id} has been completed by Technician ${order.serviceRecord?.technicianName || order.assignedTechnician} at ${formatDateTime(order.serviceRecord?.completedAt)}.\nPlease check and leave feedback.\nThank you!`

const formatShortDate = (value) => {
  if (!value) return 'the agreed time'
  return formatMytDateOnly(value, { day: 'numeric', month: 'short', year: 'numeric' })
}

const formatDateTime = (value) => {
  if (!value) return 'the scheduled time'
  return `${formatMytInstant(value)} MYT`
}
