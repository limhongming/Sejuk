const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))

export const isFutureJwtError = (error) => {
  const text = [error?.message, error?.details, error?.hint].filter(Boolean).join(' ')
  return /(?:jwt|token).*(?:issued in the future|not yet valid|not valid yet)|issued in the future/i.test(text)
}

export const retryFutureJwt = async (operation, options = {}) => {
  const attempts = options.attempts || 5
  const baseDelayMs = options.baseDelayMs ?? 350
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
