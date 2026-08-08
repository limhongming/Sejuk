import { createClient } from '@supabase/supabase-js'
import { formatMytInstant } from '../src/lib/myt.js'
import { requireRole } from './_auth.js'
import { openAIChatOptions, openAIRequestError } from './_openai.js'

export default async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'POST required' })
  const access = await requireRole(request, response, ['manager'])
  if (!access) return
  if (!process.env.OPENAI_API_KEY || !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return response.status(503).json({ error: 'AI supervisor is not configured.' })

  const orderIds = Array.isArray(request.body?.orderIds) ? [...new Set(request.body.orderIds.filter((id) => typeof id === 'string' && id.length <= 64))].slice(0, 100) : []
  if (!orderIds.length) return response.status(200).json({ alerts: [] })

  const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
  try {
    const [ordersResult, recordsResult] = await Promise.all([
      supabase.from('orders').select('id, service_type, quoted_price, status, scheduled_date').in('id', orderIds),
      supabase.from('service_records').select('id, order_id, work_done, extra_charges, final_amount, completed_at').in('order_id', orderIds),
    ])
    if (ordersResult.error || recordsResult.error) throw ordersResult.error || recordsResult.error

    const recordIds = (recordsResult.data || []).map((record) => record.id)
    const [filesResult, paymentsResult] = recordIds.length ? await Promise.all([
      supabase.from('file_uploads').select('service_record_id, file_type').in('service_record_id', recordIds).limit(600),
      supabase.from('payments').select('service_record_id, amount, method').in('service_record_id', recordIds).limit(100),
    ]) : [{ data: [], error: null }, { data: [], error: null }]
    if (filesResult.error || paymentsResult.error) throw filesResult.error || paymentsResult.error

    const recordsByOrder = Object.fromEntries((recordsResult.data || []).map((record) => [record.order_id, record]))
    const fileCountByRecord = (filesResult.data || []).reduce((result, file) => { result[file.service_record_id] = (result[file.service_record_id] || 0) + 1; return result }, {})
    const paymentByRecord = Object.fromEntries((paymentsResult.data || []).map((payment) => [payment.service_record_id, payment]))
    const structuredData = (ordersResult.data || []).map((order) => ({
      orderId: order.id,
      serviceType: order.service_type,
      quotedPrice: order.quoted_price,
      status: order.status,
      scheduledDate: order.scheduled_date,
      completion: recordsByOrder[order.id] ? {
        ...recordsByOrder[order.id],
        evidenceCount: fileCountByRecord[recordsByOrder[order.id].id] || 0,
        payment: paymentByRecord[recordsByOrder[order.id].id] || null,
      } : null,
    }))

    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini'
    const aiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model,
        ...openAIChatOptions(model, 0),
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: `You are a service operations supervisor. Current Malaysia time is ${formatMytInstant(new Date(), { dateStyle: 'full', timeStyle: 'long' })} (Asia/Kuala_Lumpur). Treat scheduled_date values as Malaysia calendar dates. Inspect only the supplied structured records. Return JSON with an alerts array. Each alert must contain orderId, severity (high|medium|low), title, detail, and action. Flag missing evidence, large quote overruns, recorded payment mismatches, empty work summaries, and overdue scheduled jobs. Payment is optional, so do not flag a missing payment. Do not invent facts.` },
          { role: 'user', content: JSON.stringify(structuredData) },
        ],
      }),
    })
    if (!aiResponse.ok) throw await openAIRequestError(aiResponse)
    const json = await aiResponse.json()
    const parsed = JSON.parse(json.choices?.[0]?.message?.content || '{"alerts": []}')
    const validOrderIds = new Set(structuredData.map((order) => order.orderId))
    const alerts = (Array.isArray(parsed.alerts) ? parsed.alerts : [])
      .filter((alert) => alert && validOrderIds.has(alert.orderId) && ['high', 'medium', 'low'].includes(alert.severity))
      .slice(0, 100)
      .map((alert, index) => ({
        id: `ai-${alert.orderId}-${index}`,
        orderId: alert.orderId,
        severity: alert.severity,
        title: String(alert.title || 'Workflow issue'),
        detail: String(alert.detail || 'Review this order.'),
        action: String(alert.action || 'Open the order and verify the record.'),
      }))
    return response.status(200).json({ alerts })
  } catch (error) {
    if (error?.code === 'PGRST205') {
      return response.status(503).json({ error: 'Supabase is connected but the operations schema is missing. Run supabase/schema.sql in the Supabase SQL Editor.' })
    }
    console.error('ai-supervisor error', error)
    return response.status(500).json({ error: 'The workflow supervisor could not complete its review.' })
  }
}
