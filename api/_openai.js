const isGpt56Model = (model) => /^gpt-5\.6(?:-|$)/.test(model)

export const openAIChatOptions = (model, temperature) => {
  if (isGpt56Model(model)) {
    return { reasoning_effort: process.env.OPENAI_REASONING_EFFORT || 'none' }
  }
  return { temperature }
}

export const openAIRequestError = async (response) => {
  const details = await response.json().catch(() => ({}))
  const message = details.error?.message || 'Unknown OpenAI error.'
  const requestId = response.headers.get('x-request-id')
  return new Error(`OpenAI request failed (${response.status}): ${message}${requestId ? ` [request ${requestId}]` : ''}`)
}
