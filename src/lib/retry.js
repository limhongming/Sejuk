const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))

const errorText = (error) => [error?.message, error?.details, error?.hint].filter(Boolean).join(' ')

export const isFutureJwtError = (error) => {
  return /(?:jwt|token).*(?:future|not yet valid|not valid yet|before it was issued)|issued in the future/i.test(errorText(error))
}

export const isJwtAuthError = (error) => isFutureJwtError(error)
  || error?.code === 'PGRST301'
  || /(?:jwt|token).*(?:expired|invalid|malformed|signature)/i.test(errorText(error))

export const retryFutureJwt = async (operation, options = {}) => {
  const attempts = options.attempts || 6
  const baseDelayMs = options.baseDelayMs ?? 400
  const sleep = options.sleep || wait
  const shouldContinue = options.shouldContinue || (() => true)

  let result
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    result = await operation()
    if (!isFutureJwtError(result?.error) || attempt === attempts - 1 || !shouldContinue()) return result
    await sleep(baseDelayMs * (attempt + 1))
  }
  return result
}

export const retryJwtOperation = async (operation, options = {}) => {
  const shouldContinue = options.shouldContinue || (() => true)
  let result = await retryFutureJwt(operation, options)
  if (!isJwtAuthError(result?.error) || !options.refresh || !shouldContinue()) return result

  const refreshed = await options.refresh()
  if (refreshed?.error) return { ...result, error: refreshed.error }

  result = await retryFutureJwt(operation, options)
  return result
}
