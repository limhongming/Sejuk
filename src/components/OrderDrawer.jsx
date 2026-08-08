import React, { useState } from 'react'
import { CalendarDays, Check, ChevronDown, CircleDollarSign, Clock3, FileUp, MapPin, MessageCircle, Play, ReceiptText, RefreshCw, Send, ShieldCheck, UserRound, X } from 'lucide-react'
import { ORDER_STATUSES } from '../data/demoData'
import { formatMytDateOnly, formatMytInstant, mytDateKey } from '../lib/myt'
import { assignmentMessage, buildWhatsAppUrl, completionMessage } from '../lib/whatsapp'
import { deleteUploadedFiles, uploadReceiptFile, uploadServiceFiles, validateServiceFiles } from '../lib/storage'
import { ActivityIcon, Avatar, FileIcon, StatusBadge } from './ui'

export const OrderDrawer = ({ order, role, technician, technicians = [], onClose, onStart, onComplete, onReview, onCloseOrder, onAssign }) => {
  const [workDone, setWorkDone] = useState('')
  const [extraCharges, setExtraCharges] = useState('0')
  const [remarks, setRemarks] = useState('')
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [receiptFile, setReceiptFile] = useState(null)
  const [files, setFiles] = useState([])
  const [fileError, setFileError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [reviewNotes, setReviewNotes] = useState(order?.reviewNotes || '')
  const [dispatchTechId, setDispatchTechId] = useState(order?.assignedTechnicianId || '')
  const [dispatchDate, setDispatchDate] = useState(order?.scheduledDate || '')

  if (!order) return null

  const isAssignedTech = role === 'technician' && order.assignedTechnicianId === technician?.id
  const isManager = role === 'manager'
  const finalAmount = Number(order.quotedPrice || 0) + (Number(extraCharges) || 0)
  const canStart = isAssignedTech && order.status === 'Assigned'
  const canComplete = isAssignedTech && order.status === 'In Progress'

  const handleFiles = (event) => {
    const nextFiles = Array.from(event.target.files || [])
    const errors = validateServiceFiles(nextFiles)
    if (errors.length) {
      setFileError(errors[0])
      return
    }
    setFileError('')
    setFiles(nextFiles)
  }

  const handleReceipt = (event) => {
    const nextFile = event.target.files?.[0] || null
    if (!nextFile) return
    const errors = validateServiceFiles([nextFile])
    if (errors.length || !nextFile.type?.startsWith('image/')) {
      setFileError('Receipt photo must be an image smaller than 10 MB.')
      return
    }
    setFileError('')
    setReceiptFile(nextFile)
  }

  const submitCompletion = async (event) => {
    event.preventDefault()
    if (!workDone.trim()) return
    setUploading(true)
    let uploadedFiles = []
    let receipt = null
    try {
      const serviceRecordId = `SR-${order.id}`
      uploadedFiles = await uploadServiceFiles(files, order.id, serviceRecordId)
      receipt = receiptFile ? await uploadReceiptFile(receiptFile, order.id, serviceRecordId) : null
      const completed = await onComplete(order.id, technician.id, {
        workDone,
        extraCharges,
        finalAmount,
        remarks,
        paymentAmount,
        paymentMethod,
        receiptPhotoPath: receipt?.path || null,
        receiptPhotoUrl: receipt?.url || null,
        files: uploadedFiles,
      })
      if (!completed) {
        await deleteUploadedFiles([...uploadedFiles, receipt].filter(Boolean))
        setFileError('The completion record could not be saved. Uploaded files were removed; please try again.')
      }
    } catch (error) {
      try { await deleteUploadedFiles([...uploadedFiles, receipt].filter(Boolean)) } catch { /* Preserve the primary error. */ }
      setFileError(error.message || 'Could not upload the selected files.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="drawer-backdrop fixed inset-0 z-50 flex justify-end bg-[#14251e]/35" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="drawer-panel scrollbar-thin flex h-full w-full max-w-[680px] flex-col overflow-y-auto bg-[#fbfdfb] shadow-2xl">
        <DrawerHeader order={order} onClose={onClose} />

        <div className="space-y-6 p-5 sm:p-7">
          <div className="grid gap-5 sm:grid-cols-[1fr_190px]">
            <div>
              <SectionTitle icon={UserRound} title="Customer brief" />
              <div className="rounded-2xl border border-[#e1e9e2] bg-white p-4">
                <div className="flex items-center gap-3">
                  <Avatar initials={initials(order.customerName)} color="#4b8b70" />
                  <div><p className="text-[13px] font-bold text-[#2b4539]">{order.customerName}</p><p className="mt-0.5 text-[11px] text-[#85928a]">{order.phone}</p></div>
                </div>
                <div className="mt-4 border-t border-[#edf1ed] pt-3"><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#a0aaa4]">Problem description</p><p className="mt-1.5 text-[12px] leading-5 text-[#53645b]">{order.problemDescription || 'No problem description added.'}</p></div>
              </div>
            </div>
            <div>
              <SectionTitle icon={Clock3} title="Schedule" />
              <div className="rounded-2xl border border-[#e1e9e2] bg-white p-4"><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#a0aaa4]">Visit date</p><p className="mt-1.5 text-[13px] font-bold text-[#2b4539]">{formatSchedule(order.scheduledDate)}</p><p className="mt-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[#a0aaa4]">Assigned to</p><p className="mt-1.5 text-[13px] font-bold text-[#2b4539]">{order.assignedTechnician || 'Unassigned'}</p></div>
            </div>
          </div>

          <WorkflowTimeline status={order.status} />

          {role === 'technician' && <TechnicianActionArea order={order} isAssignedTech={isAssignedTech} canStart={canStart} canComplete={canComplete} onStart={onStart} submitCompletion={submitCompletion} workDone={workDone} setWorkDone={setWorkDone} extraCharges={extraCharges} setExtraCharges={setExtraCharges} finalAmount={finalAmount} remarks={remarks} setRemarks={setRemarks} paymentAmount={paymentAmount} setPaymentAmount={setPaymentAmount} paymentMethod={paymentMethod} setPaymentMethod={setPaymentMethod} receiptFile={receiptFile} setReceiptFile={setReceiptFile} files={files} setFiles={setFiles} handleFiles={handleFiles} handleReceipt={handleReceipt} fileError={fileError} uploading={uploading} />}
          {role === 'admin' && <AdminDispatchArea order={order} technicians={technicians} dispatchTechId={dispatchTechId} setDispatchTechId={setDispatchTechId} dispatchDate={dispatchDate} setDispatchDate={setDispatchDate} onAssign={onAssign} />}
          {isManager && <ManagerActionArea order={order} reviewNotes={reviewNotes} setReviewNotes={setReviewNotes} onReview={onReview} onCloseOrder={onCloseOrder} />}

          {order.serviceRecord && <CompletedRecord order={order} />}
          <NotificationActions order={order} technicians={technicians} role={role} />
          <ActivityTrail events={order.audit || []} />
        </div>
      </section>
    </div>
  )
}

const DrawerHeader = ({ order, onClose }) => <div className="sticky top-0 z-10 border-b border-[#e2e9e2] bg-[#fbfdfb]/95 px-5 py-4 backdrop-blur sm:px-7">
  <div className="flex items-start justify-between gap-4">
    <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="font-mono text-[11px] font-bold text-[#718078]">{order.id}</span><StatusBadge status={order.status} /></div><h2 className="mt-2 truncate font-display text-[23px] font-bold tracking-[-0.045em] text-[#19372d]">{order.customerName}</h2><p className="mt-1 flex items-center gap-1.5 text-[12px] text-[#7b8981]"><MapPin size={13} /> {order.address}</p></div>
    <button onClick={onClose} className="soft-button h-9 min-h-9 w-9 shrink-0 p-0"><X size={17} /></button>
  </div>
  <div className="mt-4 grid grid-cols-3 gap-2"><InfoPill label="Service" value={order.serviceType} /><InfoPill label="Quoted" value={`RM ${Number(order.quotedPrice || 0).toLocaleString()}`} /><InfoPill label="Branch" value={order.branch} /></div>
</div>

const WorkflowTimeline = ({ status }) => <div><SectionTitle icon={ShieldCheck} title="Workflow" /><div className="grid grid-cols-3 gap-2 sm:grid-cols-6">{ORDER_STATUSES.map((item, index) => { const current = ORDER_STATUSES.indexOf(status); const done = index < current; const active = item === status; return <div key={item} className={`rounded-xl border p-2.5 ${active ? 'border-[#a8d0b4] bg-[#edf8ef]' : done ? 'border-[#d8e9dc] bg-[#f7fbf7]' : 'border-[#e7ece7] bg-white'}`}><span className={`flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold ${active ? 'bg-[#31845e] text-white' : done ? 'bg-[#d7ebdc] text-[#3f8460]' : 'bg-[#eff2ef] text-[#9ca9a1]'}`}>{done ? <Check size={11} /> : index + 1}</span><p className={`mt-2 text-[10px] font-bold leading-3 ${active ? 'text-[#2d7452]' : 'text-[#85928a]'}`}>{item}</p></div> })}</div></div>

const TechnicianActionArea = ({ order, isAssignedTech, canStart, canComplete, onStart, submitCompletion, workDone, setWorkDone, extraCharges, setExtraCharges, finalAmount, remarks, setRemarks, paymentAmount, setPaymentAmount, paymentMethod, receiptFile, setReceiptFile, files, setFiles, handleFiles, handleReceipt, fileError, uploading }) => {
  if (!isAssignedTech) return <div className="rounded-2xl border border-[#f0dfb7] bg-[#fff8e8] px-4 py-3 text-[12px] font-bold text-[#866120]">This job is assigned to {order.assignedTechnician || 'another technician'}. Only the assigned technician can update it.</div>
  if (canStart) return <div className="rounded-2xl border border-[#c9e3d0] bg-[#eff9f1] p-4"><p className="eyebrow text-[#3b7b59]">Next action</p><p className="mt-1 text-[13px] font-bold text-[#2c5f47]">Ready to begin this visit?</p><p className="mt-1 text-[11px] leading-5 text-[#658271]">Starting the job records your arrival and unlocks the completion form.</p><button type="button" onClick={() => onStart(order.id)} className="primary-button mt-4 w-full sm:w-auto"><Play size={14} fill="currentColor" /> Start job</button></div>
  if (!canComplete) return order.status === 'Job Done' ? <div className="rounded-2xl border border-[#cde3d3] bg-[#f1f9f2] p-4"><p className="eyebrow text-[#3b7b59]">Completion submitted</p><p className="mt-1 text-[13px] font-bold text-[#2c5f47]">The manager can now review this job.</p><p className="mt-1 text-[11px] text-[#658271]">Send the customer a feedback request while the visit is fresh.</p><a href={buildWhatsAppUrl(order.phone, completionMessage(order))} target="_blank" rel="noreferrer" className="soft-button mt-3"><MessageCircle size={14} className="text-[#33835d]" /> Message customer</a></div> : null

  return <form onSubmit={submitCompletion} className="rounded-2xl border border-[#cfe3d4] bg-[#f4fbf5] p-4 sm:p-5">
    <div className="flex items-start justify-between gap-3"><div><p className="eyebrow text-[#3b7b59]">Service completion</p><h3 className="mt-1 text-[16px] font-bold text-[#284b3a]">Close out the field visit</h3></div><span className="rounded-lg bg-[#dcefe0] px-2 py-1 text-[10px] font-bold text-[#3d7a57]">Mobile ready</span></div>
    <div className="mt-4 space-y-4">
      <label className="block"><span className="field-label">Work done *</span><textarea required value={workDone} onChange={(event) => setWorkDone(event.target.value)} className="field-input min-h-[88px] resize-none" placeholder="Describe what was completed..." /></label>
      <div className="grid gap-3 sm:grid-cols-2"><label className="block"><span className="field-label">Quoted amount</span><div className="field-input bg-[#eef5ef] text-[#718078]">RM {Number(order.quotedPrice).toLocaleString()}</div></label><label className="block"><span className="field-label">Extra charges (RM)</span><input className="field-input" type="number" min="0" value={extraCharges} onChange={(event) => setExtraCharges(event.target.value)} inputMode="decimal" /></label></div>
      <div className="flex items-center justify-between rounded-xl border border-[#cde2d2] bg-white px-3.5 py-3"><span className="text-[12px] font-bold text-[#587061]">Final amount</span><span className="font-display text-[20px] font-bold tracking-[-0.04em] text-[#245b43]">RM {finalAmount.toLocaleString()}</span></div>
      <EvidenceField files={files} setFiles={setFiles} handleFiles={handleFiles} fileError={fileError} />
      <label className="block"><span className="field-label">Remarks</span><textarea className="field-input min-h-[64px] resize-none" value={remarks} onChange={(event) => setRemarks(event.target.value)} placeholder="Any customer notes or follow-up needed?" /></label>
      <div className="border-t border-[#dce9dd] pt-4"><p className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-[#809088]">Payment received <span className="font-normal normal-case tracking-normal text-[#a0aaa4]">(optional)</span></p><div className="grid gap-3 sm:grid-cols-2"><input className="field-input" type="number" min="0" value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} placeholder="Amount (RM)" inputMode="decimal" /><select className="field-input" value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}><option value="cash">Cash</option><option value="card">Card</option><option value="transfer">Transfer</option></select></div><label className="mt-3 block"><span className="field-label">Receipt photo</span><input type="file" accept="image/*" onChange={handleReceipt} className="field-input cursor-pointer py-2 text-[11px]" />{receiptFile && <span className="mt-1 block text-[10px] font-bold text-[#4d7d5c]">Selected: {receiptFile.name}</span>}</label></div>
      <button type="submit" disabled={uploading} className="primary-button min-h-12 w-full">{uploading ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Uploading evidence...</> : <><Check size={16} /> Mark job done</>}</button>
    </div>
  </form>
}

const EvidenceField = ({ files, setFiles, handleFiles, fileError }) => <label className="block"><span className="field-label">Photos / video / PDF <span className="font-normal text-[#9aa79f]">({files.length}/6)</span></span><div className="relative flex min-h-20 cursor-pointer items-center justify-center rounded-xl border border-dashed border-[#b9d4c1] bg-white px-4 py-3 text-center transition hover:border-[#55936e]"><input type="file" multiple accept="image/*,video/*,application/pdf" onChange={handleFiles} className="absolute inset-0 cursor-pointer opacity-0" /><div><FileUp className="mx-auto text-[#55936e]" size={20} /><p className="mt-1 text-[11px] font-bold text-[#597364]">Tap to add service evidence</p><p className="mt-0.5 text-[10px] text-[#9aa79f]">Max 6 files · 10 MB each</p></div></div>{fileError && <p className="mt-2 text-[11px] font-bold text-[#a55038]">{fileError}</p>}{files.length > 0 && <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">{files.map((file, index) => <div key={`${file.name}-${index}`} className="flex items-center gap-2 rounded-lg border border-[#dce8de] bg-white px-2.5 py-2"><FileIcon type={file.type?.startsWith('image/') ? 'photo' : 'pdf'} /><span className="min-w-0 flex-1 truncate text-[10px] font-bold text-[#5d7065]">{file.name}</span><button type="button" onClick={() => setFiles(files.filter((_, fileIndex) => fileIndex !== index))} className="text-[#a9b3ad] hover:text-[#ae5a42]"><X size={13} /></button></div>)}</div>}</label>

const AdminDispatchArea = ({ order, technicians, dispatchTechId, setDispatchTechId, dispatchDate, setDispatchDate, onAssign }) => {
  if (!['New', 'Assigned'].includes(order.status)) return null
  const selectedTech = technicians.find((tech) => tech.id === dispatchTechId)
  const messageOrder = { ...order, assignedTechnician: selectedTech?.name || order.assignedTechnician, scheduledDate: dispatchDate || order.scheduledDate }
  return <div className="rounded-2xl border border-[#f0dfb7] bg-[#fffaf0] p-4"><div className="flex items-start gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ffedc8] text-[#a37125]"><RefreshCw size={17} /></span><div><p className="eyebrow text-[#9a712d]">Admin dispatch</p><h3 className="mt-1 text-[15px] font-bold text-[#654918]">Route this job</h3><p className="mt-1 text-[11px] leading-5 text-[#8a713e]">Assign a field technician and keep the visit date current.</p></div></div><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="block"><span className="field-label">Technician</span><span className="relative block"><select className="field-input appearance-none pr-8" value={dispatchTechId} onChange={(event) => setDispatchTechId(event.target.value)}><option value="">Choose technician</option>{technicians.map((tech) => <option key={tech.id} value={tech.id}>{tech.name} · {tech.branch}</option>)}</select><ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#9a885f]" size={14} /></span></label><label className="block"><span className="field-label">Visit date</span><span className="relative block"><CalendarDays className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9a885f]" size={14} /><input className="field-input pl-9" type="date" min={mytDateKey()} value={dispatchDate} onChange={(event) => setDispatchDate(event.target.value)} /></span></label></div><div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={!dispatchTechId} onClick={() => onAssign(order.id, dispatchTechId, dispatchDate)} className="primary-button bg-[#a37125] hover:bg-[#895c18]"><RefreshCw size={14} /> {order.assignedTechnician ? 'Update dispatch' : 'Assign technician'}</button>{selectedTech && <a href={buildWhatsAppUrl(selectedTech.phone, assignmentMessage(messageOrder))} target="_blank" rel="noreferrer" className="soft-button"><MessageCircle size={14} className="text-[#3c8760]" /> Notify {selectedTech.name}</a>}</div></div>
}

const ManagerActionArea = ({ order, reviewNotes, setReviewNotes, onReview, onCloseOrder }) => {
  if (order.status === 'Job Done') return <div className="rounded-2xl border border-[#ddd6f4] bg-[#f7f5ff] p-4"><div className="flex items-start gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e8e2fa] text-[#66559b]"><ShieldCheck size={17} /></span><div><p className="eyebrow text-[#66559b]">Manager review</p><h3 className="mt-1 text-[15px] font-bold text-[#493b78]">Check the service evidence</h3><p className="mt-1 text-[11px] leading-5 text-[#756c98]">Review the amount, work done, and uploaded evidence before approving the job.</p></div></div><textarea className="field-input mt-4 min-h-[76px] resize-none" value={reviewNotes} onChange={(event) => setReviewNotes(event.target.value)} placeholder="Add a short review note..." /><button type="button" onClick={() => onReview(order.id, reviewNotes)} className="primary-button mt-3 w-full bg-[#66559b] hover:bg-[#57488b]"><ShieldCheck size={15} /> Approve & mark reviewed</button></div>
  if (order.status === 'Reviewed') return <div className="rounded-2xl border border-[#ddd6f4] bg-[#f7f5ff] p-4"><p className="eyebrow text-[#66559b]">Review complete</p><p className="mt-1 text-[13px] font-bold text-[#493b78]">This job is ready to close.</p><p className="mt-1 text-[11px] text-[#756c98]">{order.reviewNotes || 'No review note added.'}</p><button type="button" onClick={() => onCloseOrder(order.id)} className="primary-button mt-4 bg-[#66559b] hover:bg-[#57488b]"><Check size={15} /> Close order</button></div>
  return null
}

const CompletedRecord = ({ order }) => <div><SectionTitle icon={ReceiptText} title="Service record" /><div className="rounded-2xl border border-[#e1e9e2] bg-white p-4"><div className="grid gap-4 sm:grid-cols-3"><InfoPill label="Technician" value={order.serviceRecord.technicianName} /><InfoPill label="Final amount" value={`RM ${Number(order.serviceRecord.finalAmount || 0).toLocaleString()}`} /><InfoPill label="Evidence" value={`${order.serviceRecord.files?.length || 0} files`} /></div><div className="mt-4 border-t border-[#edf1ed] pt-3"><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#a0aaa4]">Work done</p><p className="mt-1.5 text-[12px] leading-5 text-[#53645b]">{order.serviceRecord.workDone}</p>{order.serviceRecord.remarks && <p className="mt-3 text-[11px] italic text-[#7f8e85]">&quot;{order.serviceRecord.remarks}&quot;</p>}</div>{order.serviceRecord.payment && <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#f5f8f5] px-3 py-2 text-[11px] font-bold text-[#60756a]"><CircleDollarSign size={14} className="text-[#4e8b67]" /> Payment: RM {Number(order.serviceRecord.payment.amount || 0).toLocaleString()} via {order.serviceRecord.payment.method}{order.serviceRecord.payment.receiptPhotoUrl && <a href={order.serviceRecord.payment.receiptPhotoUrl} target="_blank" rel="noreferrer" className="ml-auto text-[#3e8060] underline">View receipt</a>}</div>}{order.serviceRecord.files?.length > 0 && <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">{order.serviceRecord.files.map((file) => <EvidencePreview key={file.id} file={file} />)}</div>}</div></div>

const EvidencePreview = ({ file }) => {
  const url = file.url || file.path
  if (!url) return <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#f1f5f1] px-2.5 py-2 text-[10px] font-bold text-[#63766b]"><FileIcon type={file.type} /> {file.name}</span>
  return <a href={url} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-xl border border-[#dfe8e0] bg-[#f8faf8] transition hover:border-[#9dc4a8]">{file.type === 'photo' ? <img src={url} alt={file.name} className="h-24 w-full object-cover" /> : file.type === 'video' ? <video src={url} className="h-24 w-full object-cover" muted preload="metadata" /> : <div className="flex h-24 items-center justify-center text-[#5d816d]"><FileIcon type="pdf" /></div>}<span className="flex items-center gap-1.5 px-2.5 py-2 text-[10px] font-bold text-[#63766b]"><FileIcon type={file.type} /><span className="truncate">{file.name}</span></span></a>
}

const NotificationActions = ({ order, technicians, role }) => {
  const assignedTech = technicians.find((tech) => tech.id === order.assignedTechnicianId)
  return <div className="flex flex-wrap gap-2">{order.status === 'Job Done' && <a href={buildWhatsAppUrl(order.phone, completionMessage(order))} target="_blank" rel="noreferrer" className="soft-button"><MessageCircle size={14} className="text-[#33835d]" /> Message customer</a>}{role !== 'technician' && assignedTech && <a href={buildWhatsAppUrl(assignedTech.phone, `Hi ${assignedTech.name}, job ${order.id} is assigned to you.`)} target="_blank" rel="noreferrer" className="soft-button"><Send size={14} className="text-[#33835d]" /> Notify technician</a>}</div>
}

const ActivityTrail = ({ events }) => <div><SectionTitle icon={Clock3} title="Activity trail" /><div className="rounded-2xl border border-[#e1e9e2] bg-white px-4 py-2">{[...events].reverse().map((event) => <div key={event.id} className="flex gap-3 border-b border-[#edf1ed] py-3 last:border-0"><ActivityIcon action={event.action} /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[12px] font-bold capitalize text-[#40554a]">{event.action.replace('-', ' ')}</p><p className="text-[10px] text-[#a1aca5]">{formatDateTime(event.createdAt)}</p></div><p className="mt-0.5 text-[11px] text-[#86938b]">by {event.performedBy}</p></div></div>)}</div></div>

const SectionTitle = ({ icon: Icon, title }) => <div className="mb-3 flex items-center gap-2"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#edf4ee] text-[#52806a]"><Icon size={14} /></span><h3 className="text-[13px] font-bold text-[#385247]">{title}</h3></div>
const InfoPill = ({ label, value }) => <div className="min-w-0 rounded-xl bg-[#f7faf7] px-3 py-2"><p className="truncate text-[9px] font-bold uppercase tracking-[0.13em] text-[#9aa69e]">{label}</p><p className="mt-1 truncate text-[11px] font-bold text-[#52665a]">{value}</p></div>
const initials = (value = '') => value.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()
const formatSchedule = (value) => value ? formatMytDateOnly(value) : 'Not scheduled'
const formatDateTime = (value) => value ? formatMytInstant(value) : 'Unknown time'
