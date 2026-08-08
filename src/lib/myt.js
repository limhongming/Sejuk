export const MYT_TIME_ZONE = 'Asia/Kuala_Lumpur'
export const MYT_OFFSET_MS = 8 * 60 * 60 * 1000
export const DAY_MS = 24 * 60 * 60 * 1000

export const isDateOnly = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

export const addDateOnlyDays = (value, days) => {
  if (!isDateOnly(value)) throw new Error(`Invalid date-only value: ${value}`)
  const [year, month, day] = value.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

export const mytDateKey = (instant = new Date()) => {
  const date = new Date(instant)
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid instant: ${instant}`)
  return new Date(date.getTime() + MYT_OFFSET_MS).toISOString().slice(0, 10)
}

export const mytStartOfDate = (value) => {
  if (!isDateOnly(value)) throw new Error(`Invalid date-only value: ${value}`)
  return new Date(`${value}T00:00:00+08:00`)
}

export const mytDateRange = (value) => ({
  start: mytStartOfDate(value),
  endExclusive: mytStartOfDate(addDateOnlyDays(value, 1)),
})

export const mytDateAtTime = (value, hour = 0, minute = 0) => {
  if (!isDateOnly(value)) throw new Error(`Invalid date-only value: ${value}`)
  const time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`
  return new Date(`${value}T${time}+08:00`)
}

export const compareDateOnly = (left, right) => {
  if (isDateOnly(left) && isDateOnly(right)) return left.localeCompare(right)
  if (isDateOnly(left)) return -1
  if (isDateOnly(right)) return 1
  return 0
}

export const formatMytDateOnly = (value, options = { dateStyle: 'medium' }) => {
  if (!isDateOnly(value)) return 'Unknown date'
  return new Intl.DateTimeFormat('en-MY', { ...options, timeZone: MYT_TIME_ZONE }).format(mytStartOfDate(value))
}

export const formatMytInstant = (value, options = { dateStyle: 'medium', timeStyle: 'short' }) => {
  if (!value) return 'Unknown time'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Unknown time'
  return new Intl.DateTimeFormat('en-MY', { ...options, timeZone: MYT_TIME_ZONE }).format(date)
}

export const mytGreeting = (instant = new Date()) => {
  const shifted = new Date(new Date(instant).getTime() + MYT_OFFSET_MS)
  const hour = shifted.getUTCHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export const isMytDateOverdue = (dateOnly, now = new Date()) => {
  if (!isDateOnly(dateOnly)) return false
  return new Date(now) >= mytStartOfDate(addDateOnlyDays(dateOnly, 1))
}

export const isInstantInRange = (value, range) => {
  if (!value) return false
  const instant = new Date(value)
  return !Number.isNaN(instant.getTime()) && instant >= range.start && instant < range.endExclusive
}

const monthStart = (dateOnly, offset = 0) => {
  const [year, month] = dateOnly.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 10)
}

const weekStart = (dateOnly) => {
  const [year, month, day] = dateOnly.split('-').map(Number)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay() || 7
  return addDateOnlyDays(dateOnly, 1 - weekday)
}

export const mytPeriodRange = (period = 'this_week', now = new Date()) => {
  const current = new Date(now)
  const today = mytDateKey(current)
  const thisWeek = weekStart(today)
  const thisMonth = monthStart(today)
  let startDate
  let endExclusive
  let label

  if (period === 'today') {
    startDate = today
    endExclusive = current
    label = `${formatMytDateOnly(today, { day: 'numeric', month: 'short', year: 'numeric' })} (MYT)`
  } else if (period === 'yesterday') {
    startDate = addDateOnlyDays(today, -1)
    endExclusive = mytStartOfDate(today)
    label = `${formatMytDateOnly(startDate, { day: 'numeric', month: 'short', year: 'numeric' })} (MYT)`
  } else if (period === 'last_week') {
    startDate = addDateOnlyDays(thisWeek, -7)
    endExclusive = mytStartOfDate(thisWeek)
    label = `${formatMytDateOnly(startDate, { day: 'numeric', month: 'short' })} - ${formatMytDateOnly(addDateOnlyDays(thisWeek, -1), { day: 'numeric', month: 'short' })} (MYT)`
  } else if (period === 'this_month') {
    startDate = thisMonth
    endExclusive = current
    label = `${formatMytDateOnly(startDate, { month: 'long', year: 'numeric' })} (MYT)`
  } else if (period === 'last_month') {
    startDate = monthStart(today, -1)
    endExclusive = mytStartOfDate(thisMonth)
    label = `${formatMytDateOnly(startDate, { month: 'long', year: 'numeric' })} (MYT)`
  } else {
    startDate = thisWeek
    endExclusive = current
    label = `${formatMytDateOnly(startDate, { day: 'numeric', month: 'short' })} - today (MYT)`
  }

  const start = mytStartOfDate(startDate)
  return {
    start,
    endExclusive,
    startIso: start.toISOString(),
    endExclusiveIso: endExclusive.toISOString(),
    startDate,
    label,
  }
}
