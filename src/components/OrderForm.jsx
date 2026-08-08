import React, { useState } from 'react'
import { Check, ChevronDown, ClipboardPlus, Copy, FileSearch, LoaderCircle, MessageCircle, Sparkles, X } from 'lucide-react'
import { SERVICE_TYPES } from '../data/demoData'
import { extractServiceDocument, mergeExtractedDocumentFields } from '../lib/document'
import { formatMytDateOnly, mytDateKey } from '../lib/myt'
import { assignmentMessage, buildWhatsAppUrl, isValidPhone, normalizePhone } from '../lib/whatsapp'

const initialForm = { customerName: '', phone: '', address: '', serviceType: SERVICE_TYPES[0], quotedPrice: '', assignedTechnicianId: '', branch: 'Shah Alam', scheduledDate: '', problemDescription: '', adminNotes: '' }

export const OrderForm = ({ technicians, onSubmit, onClose, createdOrder }) => {
  const [form, setForm] = useState(initialForm)
  const [error, setError] = useState('')
  const [documentStatus, setDocumentStatus] = useState('')
  const [extracting, setExtracting] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const handleDocument = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setExtracting(true)
    setDocumentStatus('Reading document...')
    try {
      const result = await extractServiceDocument(file)
      const fields = result.fields || {}
      setForm((current) => mergeExtractedDocumentFields(current, fields, SERVICE_TYPES))
      setDocumentStatus(result.message || 'Fields extracted. Review them before submitting.')
    } catch (documentError) {
      setDocumentStatus(documentError.message || 'Could not extract fields from this document.')
    } finally {
      setExtracting(false)
    }
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!form.customerName.trim() || !form.phone.trim() || !form.address.trim() || !form.quotedPrice) {
      setError('Please complete customer name, phone, address, and quoted price.')
      return
    }
    if (!isValidPhone(form.phone)) {
      setError('Enter a valid Malaysian phone number, for example 012 345 6789.')
      return
    }
    setError('')
    setSubmitting(true)
    const order = await onSubmit({ ...form, phone: normalizePhone(form.phone) })
    if (!order) setError('The order could not be saved. Check the notification for details.')
    setSubmitting(false)
  }

  return <div className="drawer-backdrop fixed inset-0 z-50 flex justify-end bg-[#14251e]/35" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="drawer-panel scrollbar-thin flex h-full w-full max-w-[620px] flex-col overflow-y-auto bg-[#fbfdfb] shadow-2xl">
      <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#e3eae3] bg-[#fbfdfb]/95 px-5 py-5 backdrop-blur sm:px-7"><div><p className="eyebrow">Admin portal · Module 1</p><h2 className="mt-1 font-display text-[23px] font-bold tracking-[-0.045em] text-[#19372d]">Create service order</h2><p className="mt-1 max-w-md text-[12px] leading-5 text-[#74837a]">Capture the customer brief, price the visit, and route it to the right field technician.</p></div><button onClick={onClose} className="soft-button h-9 min-h-9 w-9 p-0"><X size={17} /></button></div>
      {createdOrder ? <OrderSuccess createdOrder={createdOrder} onClose={onClose} /> : <form onSubmit={submit} className="flex-1 space-y-6 p-5 sm:p-7">
        {error && <div className="rounded-xl border border-[#f0c5b9] bg-[#fff3ef] px-3.5 py-3 text-[12px] font-bold text-[#a14e38]">{error}</div>}
        <DocumentAssist extracting={extracting} status={documentStatus} onChange={handleDocument} />
        <FormSection icon={ClipboardPlus} title="Customer details" caption="Who needs the visit?"><div className="grid gap-4 sm:grid-cols-2"><Field label="Customer name *"><input className="field-input" value={form.customerName} onChange={(event) => update('customerName', event.target.value)} placeholder="e.g. Ahmad Faiz" /></Field><Field label="Phone *"><input className="field-input" value={form.phone} onChange={(event) => update('phone', event.target.value)} placeholder="e.g. 012 345 6789" inputMode="tel" /></Field><Field label="Service address *" className="sm:col-span-2"><textarea className="field-input min-h-[74px] resize-none" value={form.address} onChange={(event) => update('address', event.target.value)} placeholder="House number, street, city" /></Field></div></FormSection>
        <FormSection title="Service brief" caption="Give the technician enough context to arrive prepared."><div className="grid gap-4 sm:grid-cols-2"><Field label="Service type *"><Select value={form.serviceType} onChange={(event) => update('serviceType', event.target.value)} options={SERVICE_TYPES} /></Field><Field label="Quoted price (RM) *"><input className="field-input" type="number" min="0" value={form.quotedPrice} onChange={(event) => update('quotedPrice', event.target.value)} placeholder="0.00" inputMode="decimal" /></Field><Field label="Problem description" className="sm:col-span-2"><textarea className="field-input min-h-[92px] resize-none" value={form.problemDescription} onChange={(event) => update('problemDescription', event.target.value)} placeholder="What is the customer experiencing?" /></Field></div></FormSection>
        <FormSection title="Dispatch details" caption="Assign a technician now or leave it in New for later routing."><div className="grid gap-4 sm:grid-cols-2"><Field label="Assigned technician"><Select value={form.assignedTechnicianId} onChange={(event) => update('assignedTechnicianId', event.target.value)} options={[{ value: '', label: 'Leave unassigned' }, ...technicians.map((tech) => ({ value: tech.id, label: `${tech.name} · ${tech.branch}` }))]} /></Field><Field label="Branch"><Select value={form.branch} onChange={(event) => update('branch', event.target.value)} options={['Shah Alam', 'Petaling Jaya', 'Klang', 'Puchong', 'Subang Jaya', 'Cyberjaya', 'Kota Damansara']} /></Field><Field label="Scheduled date"><input className="field-input" type="date" min={mytDateKey()} value={form.scheduledDate} onChange={(event) => update('scheduledDate', event.target.value)} /></Field><Field label="Admin notes"><input className="field-input" value={form.adminNotes} onChange={(event) => update('adminNotes', event.target.value)} placeholder="Optional internal note" /></Field></div></FormSection>
        <div className="flex flex-col-reverse gap-2 border-t border-[#e6ece6] pt-5 sm:flex-row sm:justify-end"><button type="button" onClick={onClose} className="soft-button">Cancel</button><button type="submit" disabled={submitting} className="primary-button">{submitting ? <LoaderCircle size={15} className="animate-spin" /> : <ClipboardPlus size={15} />} {submitting ? 'Saving order...' : 'Create service order'}</button></div>
      </form>}
    </section>
  </div>
}

const DocumentAssist = ({ extracting, status, onChange }) => <div className="rounded-2xl border border-[#dbe7f1] bg-[#f4f9fd] p-4"><div className="flex items-start gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#e2eff8] text-[#3b7697]"><Sparkles size={15} /></span><div className="min-w-0 flex-1"><p className="text-[12px] font-bold text-[#315a72]">AI document assist <span className="ml-1 rounded-full bg-[#e4eff6] px-1.5 py-0.5 text-[9px] uppercase tracking-[0.1em] text-[#58809a]">Optional</span></p><p className="mt-1 text-[11px] leading-4 text-[#6e8796]">Upload a quotation image to pre-fill the order. JPG, PNG, or WebP under 4 MB. Always review extracted fields.</p>{status && <p className="mt-2 text-[10px] font-bold text-[#4c7892]">{status}</p>}</div><label className={`soft-button min-h-8 shrink-0 px-2.5 text-[10px] ${extracting ? 'pointer-events-none opacity-60' : 'cursor-pointer'}`}><input type="file" accept="image/jpeg,image/png,image/webp" onChange={onChange} className="sr-only" />{extracting ? <LoaderCircle size={13} className="animate-spin" /> : <FileSearch size={13} />} {extracting ? 'Reading' : 'Import'}</label></div></div>

const OrderSuccess = ({ createdOrder, onClose }) => <div className="flex-1 p-5 sm:p-7"><div className="rounded-2xl border border-[#cce4d3] bg-[#eef9f0] p-5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2f8560] text-white"><Check size={20} /></span><p className="mt-4 eyebrow text-[#39805e]">Order created successfully</p><h3 className="mt-1 font-display text-[25px] font-bold tracking-[-0.04em] text-[#1c503d]">{createdOrder.id}</h3><p className="mt-2 text-[12px] leading-5 text-[#547262]">{createdOrder.customerName} is ready for the next step. The order is currently <strong>{createdOrder.status}</strong>.</p></div><div className="mt-4 rounded-2xl border border-[#e0e9e1] bg-white p-4"><div className="flex items-center justify-between gap-3"><span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#839189]">Order summary</span><span className="font-mono text-[11px] font-bold text-[#446252]">{createdOrder.id}</span></div><dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4"><SummaryItem label="Customer" value={createdOrder.customerName} /><SummaryItem label="Service" value={createdOrder.serviceType} /><SummaryItem label="Quoted price" value={`RM ${createdOrder.quotedPrice.toLocaleString()}`} /><SummaryItem label="Technician" value={createdOrder.assignedTechnician || 'Unassigned'} /><SummaryItem label="Branch" value={createdOrder.branch} /><SummaryItem label="Scheduled" value={createdOrder.scheduledDate ? formatMytDateOnly(createdOrder.scheduledDate) : 'To be scheduled'} /></dl></div><div className="mt-5 flex flex-wrap gap-2">{createdOrder.assignedTechnicianPhone && <a className="primary-button" href={buildWhatsAppUrl(createdOrder.assignedTechnicianPhone, assignmentMessage(createdOrder))} target="_blank" rel="noreferrer"><MessageCircle size={15} /> Notify technician</a>}<button className="soft-button" onClick={() => navigator.clipboard?.writeText(createdOrder.id)}><Copy size={14} /> Copy order ID</button><button className="soft-button" onClick={onClose}>Back to orders</button></div></div>

const FormSection = ({ icon: Icon, title, caption, children }) => <section><div className="mb-3 flex items-center gap-2.5">{Icon && <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#eaf4ec] text-[#3c8063]"><Icon size={15} /></span>}<div><h3 className="text-[13px] font-bold text-[#284237]">{title}</h3><p className="mt-0.5 text-[11px] text-[#89968e]">{caption}</p></div></div>{children}</section>
const Field = ({ label, className = '', children }) => <label className={`block ${className}`}><span className="field-label">{label}</span>{children}</label>
const Select = ({ options, ...props }) => <span className="relative block"><select className="field-input appearance-none pr-9" {...props}>{options.map((option) => typeof option === 'string' ? <option key={option} value={option}>{option}</option> : <option key={option.value} value={option.value}>{option.label}</option>)}</select><ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#829188]" size={14} /></span>
const SummaryItem = ({ label, value }) => <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#9aa69e]">{label}</dt><dd className="mt-1 truncate text-[12px] font-bold text-[#3d5649]">{value}</dd></div>
