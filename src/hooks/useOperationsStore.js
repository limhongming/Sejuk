import { useEffect, useRef, useState } from 'react'
import { cloneDemoOrders, TECHNICIANS } from '../data/demoData'
import { isJwtAuthError, retryJwtOperation } from '../lib/retry'
import { getStoredFileUrls } from '../lib/storage'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { normalizePhone } from '../lib/whatsapp'

const STORAGE_KEY = 'sejuk-sejuk-orders-v1'

const uid = (prefix = 'id') => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

const loadOrders = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? JSON.parse(stored) : cloneDemoOrders()
  } catch {
    return cloneDemoOrders()
  }
}

const nextOrderId = (orders) => {
  const max = orders.reduce((highest, order) => {
    const numeric = Number.parseInt(order.id.replace(/\D/g, ''), 10)
    return Number.isNaN(numeric) ? highest : Math.max(highest, numeric)
  }, 1000)
  return `ORDER${String(max + 1).padStart(4, '0')}`
}

const auditEvent = (action, performedBy, details = {}, createdAt = new Date().toISOString()) => ({
  id: uid('audit'),
  action,
  performedBy,
  details,
  createdAt,
})

const withAudit = (order, action, performedBy, details = {}) => ({
  ...order,
  audit: [...(order.audit || []), auditEvent(action, performedBy, details)],
  updatedAt: new Date().toISOString(),
})

const normalizeStatus = (status) => status === 'Pending' ? 'Assigned' : status

const fromRemoteOrder = (row, technician, serviceRecord, audit = []) => ({
  id: row.id,
  customerName: row.customer_name,
  phone: row.phone,
  address: row.address,
  problemDescription: row.problem_description,
  serviceType: row.service_type,
  quotedPrice: Number(row.quoted_price || 0),
  assignedTechnicianId: row.assigned_technician_id,
  assignedTechnician: technician?.name || null,
  assignedTechnicianPhone: technician?.phone || null,
  branch: row.branch,
  scheduledDate: row.scheduled_date,
  startedAt: row.started_at,
  status: normalizeStatus(row.status),
  adminNotes: row.admin_notes,
  reviewNotes: row.review_notes,
  reviewedBy: row.reviewed_by,
  reviewedAt: row.reviewed_at,
  closedAt: row.closed_at,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  serviceRecord: serviceRecord || null,
  audit,
})

const groupBy = (rows, key) => rows.reduce((result, row) => {
  const value = row[key]
  result[value] ||= []
  result[value].push(row)
  return result
}, {})

const throwIfError = (result, context) => {
  if (result.error) {
    const paymentPolicyOutdated = result.error.code === '42501' && /payments/i.test(result.error.message)
    const message = paymentPolicyOutdated
      ? 'The technician payment policy is outdated. Rerun supabase/rls.sql in the Supabase SQL Editor, then retry.'
      : result.error.message
    const error = new Error(`${context}: ${message}`)
    error.code = result.error.code
    throw error
  }
  return result.data
}

export const useOperationsStore = ({ authEnabled = false, session = null } = {}) => {
  const [orders, setOrders] = useState(() => isSupabaseConfigured ? [] : loadOrders())
  const [technicians, setTechnicians] = useState(TECHNICIANS)
  const [syncError, setSyncError] = useState('')
  const [syncStatus, setSyncStatus] = useState(isSupabaseConfigured ? 'idle' : 'local')
  const [reloadVersion, setReloadVersion] = useState(0)
  const loadedUserIdRef = useRef(null)

  useEffect(() => {
    if (!isSupabaseConfigured) localStorage.setItem(STORAGE_KEY, JSON.stringify(orders))
  }, [orders])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined
    if (authEnabled && !session) {
      loadedUserIdRef.current = null
      setOrders([])
      setTechnicians(TECHNICIANS)
      setSyncError('')
      setSyncStatus('idle')
      return undefined
    }
    let active = true
    const userId = session?.user?.id || null
    setSyncError('')
    setSyncStatus('loading')
    if (authEnabled && loadedUserIdRef.current !== userId) setOrders([])

    const loadRemoteOrders = async () => {
      try {
        const batch = await retryJwtOperation(async () => {
          const data = await Promise.all([
            supabase.from('orders').select('*').order('created_at', { ascending: false }),
            supabase.from('technicians').select('id, name, phone, branch, active').eq('active', true),
            supabase.from('service_records').select('*'),
            supabase.from('file_uploads').select('*'),
            supabase.from('payments').select('*'),
            supabase.from('audit_logs').select('*').order('created_at', { ascending: true }),
          ])
          return { data, error: data.find((result) => isJwtAuthError(result.error))?.error || null }
        }, {
          refresh: () => supabase.auth.refreshSession(),
          shouldContinue: () => active,
        })
        if (batch.error) throwIfError(batch, 'Could not authenticate data request')
        const results = batch.data
        const labels = ['orders', 'technicians', 'service records', 'file uploads', 'payments', 'audit logs']
        results.forEach((result, index) => throwIfError(result, `Could not load ${labels[index]}`))
        if (!active) return

        const [ordersRows, technicianRows, recordRows, fileRows, paymentRows, auditRows] = results.map((result) => result.data || [])
        const remoteTechnicians = technicianRows.map((tech, index) => ({
          ...tech,
          initials: tech.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
          color: TECHNICIANS[index % TECHNICIANS.length].color,
        }))
        if (remoteTechnicians.length) setTechnicians(remoteTechnicians)

        const allPaths = [
          ...fileRows.map((file) => file.file_url),
          ...paymentRows.map((payment) => payment.receipt_photo_url),
        ]
        const urlsByPath = await getStoredFileUrls(allPaths)
        const techniciansById = Object.fromEntries(remoteTechnicians.map((tech) => [tech.id, tech]))
        const filesByRecord = groupBy(fileRows, 'service_record_id')
        const paymentsByRecord = groupBy(paymentRows, 'service_record_id')
        const recordsByOrder = Object.fromEntries(recordRows.map((record) => [record.order_id, {
          id: record.id,
          orderId: record.order_id,
          technicianId: record.technician_id,
          technicianName: techniciansById[record.technician_id]?.name,
          workDone: record.work_done,
          extraCharges: Number(record.extra_charges || 0),
          finalAmount: Number(record.final_amount || 0),
          remarks: record.remarks,
          startedAt: record.started_at,
          completedAt: record.completed_at,
          files: (filesByRecord[record.id] || []).map((file) => ({
            id: file.id,
            name: file.file_url.split('/').pop(),
            type: file.file_type,
            size: file.file_size,
            path: file.file_url,
            url: urlsByPath[file.file_url],
          })),
          payment: paymentsByRecord[record.id]?.[0] ? {
            amount: Number(paymentsByRecord[record.id][0].amount || 0),
            method: paymentsByRecord[record.id][0].method,
            receiptPhotoPath: paymentsByRecord[record.id][0].receipt_photo_url,
            receiptPhotoUrl: urlsByPath[paymentsByRecord[record.id][0].receipt_photo_url],
            recordedAt: paymentsByRecord[record.id][0].recorded_at,
          } : null,
        }]))
        const auditsByOrder = groupBy(auditRows, 'order_id')

        setOrders(ordersRows.map((row) => fromRemoteOrder(
          row,
          techniciansById[row.assigned_technician_id],
          recordsByOrder[row.id],
          (auditsByOrder[row.id] || []).map((event) => ({
            id: event.id,
            action: event.action,
            performedBy: event.performed_by,
            details: event.details,
            createdAt: event.created_at,
          })),
        )))
        loadedUserIdRef.current = userId
        setSyncError('')
        setSyncStatus('ready')
      } catch (error) {
        if (active) {
          setSyncError(error.code === 'PGRST205'
            ? 'Supabase setup required: run supabase/schema.sql in the SQL Editor, then refresh this page.'
            : error.message || 'Could not load Supabase data.')
          setSyncStatus('error')
        }
      }
    }

    void loadRemoteOrders()
    return () => { active = false }
  }, [authEnabled, session?.user?.id, reloadVersion])

  const retrySync = () => setReloadVersion((current) => current + 1)

  const createOrder = async (form, performedBy = 'Admin') => {
    const assigned = technicians.find((tech) => tech.id === form.assignedTechnicianId)
    const values = {
      customerName: form.customerName,
      phone: normalizePhone(form.phone),
      address: form.address,
      serviceType: form.serviceType,
      problemDescription: form.problemDescription,
      quotedPrice: Number(form.quotedPrice) || 0,
      assignedTechnicianId: assigned?.id || null,
      assignedTechnician: assigned?.name || null,
      assignedTechnicianPhone: assigned?.phone || null,
      branch: form.branch || 'Shah Alam',
      scheduledDate: form.scheduledDate || null,
      status: assigned ? 'Assigned' : 'New',
      adminNotes: form.adminNotes || '',
    }

    if (supabase && isSupabaseConfigured) {
      const data = throwIfError(await supabase.rpc('create_service_order', {
        p_customer_name: values.customerName,
        p_phone: values.phone,
        p_address: values.address,
        p_problem_description: values.problemDescription || null,
        p_service_type: values.serviceType,
        p_quoted_price: values.quotedPrice,
        p_assigned_technician_id: values.assignedTechnicianId,
        p_admin_notes: values.adminNotes || null,
        p_branch: values.branch,
        p_scheduled_date: values.scheduledDate,
        p_performed_by: performedBy,
      }), 'Could not create order')
      const events = [auditEvent('created', performedBy, { serviceType: values.serviceType, quotedPrice: values.quotedPrice }, data.created_at)]
      if (assigned) events.push(auditEvent('assigned', performedBy, { technician: assigned.name }, data.created_at))
      const created = fromRemoteOrder(data, assigned, null, events)
      setOrders((current) => [created, ...current])
      return created
    }

    const now = new Date().toISOString()
    let created = {
      id: nextOrderId(orders),
      ...values,
      createdAt: now,
      updatedAt: now,
      serviceRecord: null,
      audit: [],
    }
    created = withAudit(created, 'created', performedBy, { serviceType: created.serviceType, quotedPrice: created.quotedPrice })
    if (assigned) created = withAudit(created, 'assigned', performedBy, { technician: assigned.name })
    setOrders((current) => [created, ...current])
    return created
  }

  const startJob = async (orderId, technicianId) => {
    const technician = technicians.find((tech) => tech.id === technicianId)
    const current = orders.find((order) => order.id === orderId)
    if (!current || current.assignedTechnicianId !== technicianId || current.status !== 'Assigned') throw new Error('This job is not Assigned to the selected technician.')

    if (supabase && isSupabaseConfigured) {
      const data = throwIfError(await supabase.rpc('start_service_job', {
        p_order_id: orderId,
        p_technician_id: technicianId,
        p_performed_by: technician?.name || 'Technician',
      }), 'Could not start job')
      const next = withAudit(fromRemoteOrder(data, technician, current.serviceRecord, current.audit), 'started', technician?.name || 'Technician', { at: data.started_at })
      setOrders((items) => items.map((order) => order.id === orderId ? next : order))
      return next
    }

    const next = withAudit({ ...current, status: 'In Progress', startedAt: new Date().toISOString() }, 'started', technician?.name || 'Technician')
    setOrders((items) => items.map((order) => order.id === orderId ? next : order))
    return next
  }

  const completeJob = async (orderId, technicianId, payload) => {
    const technician = technicians.find((tech) => tech.id === technicianId)
    const current = orders.find((order) => order.id === orderId)
    if (!current || current.assignedTechnicianId !== technicianId || current.status !== 'In Progress') throw new Error('Only the assigned technician can complete an In Progress job.')

    if (supabase && isSupabaseConfigured) {
      const data = throwIfError(await supabase.rpc('complete_service_job', {
        p_order_id: orderId,
        p_technician_id: technicianId,
        p_work_done: payload.workDone,
        p_extra_charges: Number(payload.extraCharges) || 0,
        p_remarks: payload.remarks || null,
        p_files: (payload.files || []).map((file) => ({ path: file.path, type: file.type, size: file.size })),
        p_payment_amount: payload.paymentAmount ? Number(payload.paymentAmount) : null,
        p_payment_method: payload.paymentAmount ? payload.paymentMethod : null,
        p_receipt_photo_path: payload.receiptPhotoPath || null,
        p_performed_by: technician?.name || 'Technician',
      }), 'Could not complete job')
      const record = data.serviceRecord
      const payment = data.payment
      const serviceRecord = {
        id: record.id,
        orderId,
        technicianId,
        technicianName: technician?.name || current.assignedTechnician,
        workDone: record.work_done,
        extraCharges: Number(record.extra_charges || 0),
        finalAmount: Number(record.final_amount || 0),
        remarks: record.remarks,
        startedAt: record.started_at,
        completedAt: record.completed_at,
        files: payload.files || [],
        payment: payment ? {
          amount: Number(payment.amount || 0),
          method: payment.method,
          receiptPhotoPath: payment.receipt_photo_url,
          receiptPhotoUrl: payload.receiptPhotoUrl || null,
          recordedAt: payment.recorded_at,
        } : null,
      }
      const next = withAudit(fromRemoteOrder(data.order, technician, serviceRecord, current.audit), 'completed', technician?.name || 'Technician', { finalAmount: serviceRecord.finalAmount, files: serviceRecord.files.length })
      setOrders((items) => items.map((order) => order.id === orderId ? next : order))
      return next
    }

    const completedAt = new Date().toISOString()
    const serviceRecord = {
      id: uid('service'),
      orderId,
      technicianId,
      technicianName: technician?.name || current.assignedTechnician,
      workDone: payload.workDone,
      extraCharges: Number(payload.extraCharges) || 0,
      finalAmount: current.quotedPrice + (Number(payload.extraCharges) || 0),
      remarks: payload.remarks || '',
      startedAt: current.startedAt || completedAt,
      completedAt,
      files: payload.files || [],
      payment: payload.paymentAmount ? {
        amount: Number(payload.paymentAmount),
        method: payload.paymentMethod,
        receiptPhotoPath: payload.receiptPhotoPath || null,
        receiptPhotoUrl: payload.receiptPhotoUrl || null,
        recordedAt: completedAt,
      } : null,
    }
    const next = withAudit({ ...current, status: 'Job Done', serviceRecord }, 'completed', technician?.name || 'Technician', { finalAmount: serviceRecord.finalAmount, files: serviceRecord.files.length })
    setOrders((items) => items.map((order) => order.id === orderId ? next : order))
    return next
  }

  const reviewOrder = async (orderId, reviewer, reviewNotes) => {
    const current = orders.find((order) => order.id === orderId)
    if (!current || current.status !== 'Job Done') throw new Error('Only Job Done orders can be reviewed.')

    if (supabase && isSupabaseConfigured) {
      const data = throwIfError(await supabase.rpc('review_service_order', {
        p_order_id: orderId,
        p_review_notes: reviewNotes || null,
        p_reviewer: reviewer,
      }), 'Could not review order')
      const next = withAudit(fromRemoteOrder(data, technicians.find((tech) => tech.id === data.assigned_technician_id), current.serviceRecord, current.audit), 'reviewed', reviewer, { notes: reviewNotes })
      setOrders((items) => items.map((order) => order.id === orderId ? next : order))
      return next
    }

    const next = withAudit({ ...current, status: 'Reviewed', reviewNotes, reviewedBy: reviewer, reviewedAt: new Date().toISOString() }, 'reviewed', reviewer, { notes: reviewNotes })
    setOrders((items) => items.map((order) => order.id === orderId ? next : order))
    return next
  }

  const closeOrder = async (orderId, reviewer) => {
    const current = orders.find((order) => order.id === orderId)
    if (!current || current.status !== 'Reviewed') throw new Error('Only Reviewed orders can be closed.')

    if (supabase && isSupabaseConfigured) {
      const data = throwIfError(await supabase.rpc('close_service_order', { p_order_id: orderId, p_reviewer: reviewer }), 'Could not close order')
      const next = withAudit(fromRemoteOrder(data, technicians.find((tech) => tech.id === data.assigned_technician_id), current.serviceRecord, current.audit), 'closed', reviewer)
      setOrders((items) => items.map((order) => order.id === orderId ? next : order))
      return next
    }

    const next = withAudit({ ...current, status: 'Closed', closedAt: new Date().toISOString() }, 'closed', reviewer)
    setOrders((items) => items.map((order) => order.id === orderId ? next : order))
    return next
  }

  const assignOrder = async (orderId, technicianId, scheduledDate, performedBy = 'Admin') => {
    const technician = technicians.find((tech) => tech.id === technicianId)
    const current = orders.find((order) => order.id === orderId)
    if (!current || !technician) throw new Error('Select a valid order and technician.')
    if (!['New', 'Assigned'].includes(current.status)) throw new Error('Only New or Assigned orders can be dispatched.')
    const action = current.assignedTechnicianId !== technicianId ? 'assigned' : current.scheduledDate !== scheduledDate ? 'rescheduled' : 'assigned'

    if (supabase && isSupabaseConfigured) {
      const data = throwIfError(await supabase.rpc('assign_service_order', {
        p_order_id: orderId,
        p_technician_id: technicianId,
        p_scheduled_date: scheduledDate || null,
        p_performed_by: performedBy,
      }), 'Could not dispatch order')
      const next = withAudit(fromRemoteOrder(data, technician, current.serviceRecord, current.audit), action, performedBy, { technician: technician.name, scheduledDate: data.scheduled_date })
      setOrders((items) => items.map((order) => order.id === orderId ? next : order))
      return next
    }

    const next = withAudit({
      ...current,
      assignedTechnicianId: technician.id,
      assignedTechnician: technician.name,
      assignedTechnicianPhone: technician.phone,
      scheduledDate: scheduledDate || current.scheduledDate,
      status: 'Assigned',
    }, action, performedBy, { technician: technician.name })
    setOrders((items) => items.map((order) => order.id === orderId ? next : order))
    return next
  }

  const resetDemo = () => {
    if (isSupabaseConfigured) return false
    setOrders(cloneDemoOrders())
    return true
  }

  return {
    orders,
    technicians,
    syncError,
    syncStatus,
    retrySync,
    createOrder,
    startJob,
    completeJob,
    reviewOrder,
    closeOrder,
    assignOrder,
    resetDemo,
  }
}
