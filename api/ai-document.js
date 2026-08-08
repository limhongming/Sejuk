import { requireRole } from './_auth.js'
import { openAIChatOptions, openAIRequestError } from './_openai.js'
import { isDateOnly } from '../src/lib/myt.js'

const cleanText = (value, maxLength) => {
  if (typeof value !== 'string') return null
  const result = value.trim().slice(0, maxLength)
  return result || null
}

const cleanPrice = (value) => {
  if (value === null || value === undefined || value === '') return null
  const number = typeof value === 'number' ? value : Number(String(value).replace(/rm/gi, '').replace(/,/g, '').trim())
  return Number.isFinite(number) && number >= 0 ? number : null
}

export const normalizeDocumentFields = (fields = {}) => {
  const scheduledDate = cleanText(fields.scheduledDate, 10)
  const confidence = fields.confidence === null || fields.confidence === undefined ? Number.NaN : Number(fields.confidence)
  return {
    customerName: cleanText(fields.customerName, 160),
    phone: cleanText(fields.phone ?? fields.phoneNumber, 40),
    address: cleanText(fields.address ?? fields.serviceAddress ?? fields.customerAddress, 500),
    serviceType: cleanText(fields.serviceType, 80),
    problemDescription: cleanText(fields.problemDescription ?? fields.serviceDetails, 2000),
    quotedPrice: cleanPrice(fields.quotedPrice),
    scheduledDate: isDateOnly(scheduledDate) ? scheduledDate : null,
    confidence: Number.isFinite(confidence) ? Math.min(1, Math.max(0, confidence)) : null,
  }
}

export default async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'POST required' })
  const access = await requireRole(request, response, ['admin', 'manager'])
  if (!access) return
  if (!process.env.OPENAI_API_KEY) return response.status(503).json({ error: 'Document AI is not configured.' })

  const { dataUrl, mimeType, fileName } = request.body || {}
  if (!dataUrl || typeof dataUrl !== 'string' || dataUrl.length > 6_000_000) return response.status(400).json({ error: 'A document under 4 MB is required.' })
  if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(mimeType)) return response.status(400).json({ error: 'Only an image or PDF is supported.' })
  if (mimeType === 'application/pdf') return response.status(400).json({ error: 'Convert the PDF to an image before using document extraction.' })

  try {
    const model = process.env.OPENAI_VISION_MODEL || 'gpt-4o-mini'
    const aiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model,
        ...openAIChatOptions(model, 0),
        response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: 'Extract structured service-order fields from the supplied document. Return exactly one JSON object with customerName, phone, address, serviceType, problemDescription, quotedPrice, scheduledDate, and confidence. Extract the customer phone number and full service address whenever visible. serviceType must be one of: Aircond Cleaning, Repair, Gas Refill, Installation, General Servicing. quotedPrice must be a number without currency text. scheduledDate must be YYYY-MM-DD. Use null when a field is not visible and do not invent values.' }, { role: 'user', content: [{ type: 'text', text: `Filename: ${fileName || 'uploaded document'}` }, { type: 'image_url', image_url: { url: dataUrl } }] }],
      }),
    })
    if (!aiResponse.ok) throw await openAIRequestError(aiResponse)
    const json = await aiResponse.json()
    const content = json.choices?.[0]?.message?.content || '{}'
    const cleanContent = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
    let fields
    try {
      fields = normalizeDocumentFields(JSON.parse(cleanContent))
    } catch {
      throw new Error('OpenAI returned an invalid structured response.')
    }
    return response.status(200).json({ fields })
  } catch (error) {
    console.error('ai-document error', error)
    return response.status(502).json({ error: error.message || 'Document extraction failed.' })
  }
}
