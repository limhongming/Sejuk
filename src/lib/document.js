import { authenticatedJsonHeaders } from './api.js'

const viteEnv = import.meta.env || {}

export const mergeExtractedDocumentFields = (current, fields = {}, serviceTypes = []) => ({
  ...current,
  customerName: fields.customerName || current.customerName,
  phone: fields.phone || fields.phoneNumber || current.phone,
  address: fields.address || fields.serviceAddress || current.address,
  serviceType: serviceTypes.includes(fields.serviceType) ? fields.serviceType : current.serviceType,
  quotedPrice: fields.quotedPrice ?? current.quotedPrice,
  scheduledDate: fields.scheduledDate || current.scheduledDate,
  problemDescription: fields.problemDescription || fields.serviceDetails || current.problemDescription,
})

export const extractServiceDocument = async (file) => {
  if (!file) return { fields: {}, source: 'none' }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Upload a JPG, PNG, or WebP image for document extraction.')
  if (file.size > 4 * 1024 * 1024) throw new Error('Document must be smaller than 4 MB for AI extraction.')

  if (viteEnv.VITE_ENABLE_AI_API === 'true') {
    const dataUrl = await readAsDataUrl(file)
    const response = await fetch('/api/ai-document', {
      method: 'POST',
      headers: await authenticatedJsonHeaders(),
      body: JSON.stringify({ fileName: file.name, mimeType: file.type, dataUrl }),
    })
    if (response.ok) return { ...(await response.json()), source: 'AI document extraction' }
    const error = await response.json().catch(() => ({}))
    throw new Error(error.error || `AI document endpoint returned ${response.status}.`)
  }

  const amount = file.name.match(/(?:rm|amount|price)[-_ ]?(\d+(?:\.\d+)?)/i)?.[1]
  return {
    fields: amount ? { quotedPrice: amount } : {},
    source: 'local fallback',
    message: amount ? 'Recovered an amount from the filename. Configure the AI endpoint for document extraction.' : 'Configure the AI endpoint to extract fields from this document.',
  }
}

const readAsDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result)
  reader.onerror = () => reject(new Error('Could not read the document.'))
  reader.readAsDataURL(file)
})
