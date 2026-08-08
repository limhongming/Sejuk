import { ArrowUpRight, ChevronRight, ClipboardList, Filter, Plus, Search, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { formatMytDateOnly, formatMytInstant, mytGreeting } from '../lib/myt'
import { MetricCard, OrderRow, SectionHeading, StatusBadge } from './ui'

const statuses = ['New', 'Assigned', 'In Progress', 'Job Done', 'Reviewed', 'Closed']

export const AdminView = ({ orders, technicians, activeView, onCreate, onOpenOrder, onNavigate }) => {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [technicianId, setTechnicianId] = useState('')
  const [branch, setBranch] = useState('')

  if (activeView === 'create') return <CreateOrderLanding onCreate={onCreate} />
  if (activeView === 'orders') {
    const normalizedQuery = query.trim().toLowerCase()
    const filtered = orders.filter((order) => {
      const searchable = `${order.id} ${order.customerName} ${order.phone} ${order.serviceType} ${order.assignedTechnician || ''} ${order.branch || ''}`.toLowerCase()
      return (!normalizedQuery || searchable.includes(normalizedQuery))
        && (!status || order.status === status)
        && (!technicianId || order.assignedTechnicianId === technicianId)
        && (!branch || order.branch === branch)
    })
    const branches = [...new Set(orders.map((order) => order.branch).filter(Boolean))].sort()
    const hasFilters = Boolean(query || status || technicianId || branch)
    const clearFilters = () => { setQuery(''); setStatus(''); setTechnicianId(''); setBranch('') }

    return <AllOrdersView
      orders={orders}
      filtered={filtered}
      technicians={technicians}
      branches={branches}
      query={query}
      setQuery={setQuery}
      status={status}
      setStatus={setStatus}
      technicianId={technicianId}
      setTechnicianId={setTechnicianId}
      branch={branch}
      setBranch={setBranch}
      hasFilters={hasFilters}
      clearFilters={clearFilters}
      onCreate={onCreate}
      onOpenOrder={onOpenOrder}
    />
  }

  return <AdminOverview orders={orders} technicians={technicians} onCreate={onCreate} onOpenOrder={onOpenOrder} onViewAll={() => onNavigate('orders')} />
}

const AdminOverview = ({ orders, technicians, onCreate, onOpenOrder, onViewAll }) => {
  const open = orders.filter((order) => ['New', 'Assigned', 'In Progress'].includes(order.status)).length
  const done = orders.filter((order) => ['Job Done', 'Reviewed', 'Closed'].includes(order.status)).length
  const unassigned = orders.filter((order) => !order.assignedTechnicianId).length
  const latestOrders = orders.slice(0, 8)

  return <div className="space-y-6">
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div><p className="eyebrow">Admin workspace · operations desk</p><h2 className="mt-1 font-display text-[25px] font-bold tracking-[-0.05em] text-[#1a2b23]">{mytGreeting()}, Maya</h2><p className="mt-1 text-[12px] text-[#77857d]">Keep the field team moving with a clean handoff.</p></div>
      <button onClick={onCreate} className="primary-button w-fit"><Plus size={15} /> New service order</button>
    </div>
    <div className="grid gap-3 sm:grid-cols-3"><MetricCard label="Open work" value={open} detail="New, assigned, or in progress" icon={ClipboardList} accent="blue" /><MetricCard label="Completed pipeline" value={done} detail="Ready for review or closed" icon={Sparkles} accent="green" /><MetricCard label="Needs assignment" value={unassigned} detail="Orders waiting for a technician" icon={ArrowUpRight} accent="amber" /></div>
    <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
      <div className="panel overflow-hidden">
        <div className="border-b border-[#e5ebe5] p-5"><SectionHeading eyebrow="Dispatch board" title="Latest service orders" description="The eight most recently created orders" action={<span className="text-[11px] font-bold text-[#849189]">{latestOrders.length} shown</span>} /></div>
        <div className="divide-y divide-[#edf1ed]">{latestOrders.length ? latestOrders.map((order) => <OrderRow key={order.id} order={order} tech={technicians.find((tech) => tech.id === order.assignedTechnicianId)} onClick={() => onOpenOrder(order.id)} />) : <EmptyOrders />}</div>
        {orders.length > 0 && <button onClick={onViewAll} className="flex w-full items-center justify-center gap-1 border-t border-[#edf1ed] px-4 py-3 text-[11px] font-bold text-[#4b866c] transition hover:bg-[#f8fbf8]">View all {orders.length} service orders <ArrowUpRight size={13} /></button>}
      </div>
      <div className="space-y-4"><WorkflowHealth orders={orders} /><div className="relative overflow-hidden rounded-2xl bg-[#e8f2e6] p-5"><div className="absolute -right-5 -top-7 h-28 w-28 rounded-full border-[17px] border-[#c8dfbd]" /><div className="relative"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#d0e7c8] text-[#4b865e]"><Sparkles size={17} /></span><h3 className="mt-4 font-display text-[18px] font-bold tracking-[-0.035em] text-[#315d42]">Keep the handoff traceable</h3><p className="mt-1.5 text-[11px] leading-5 text-[#66816c]">Every assignment, start, completion, and review is recorded in the activity trail.</p>{orders[0] && <button onClick={() => onOpenOrder(orders[0].id)} className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold text-[#3e7954]">Inspect latest order <ArrowUpRight size={13} /></button>}</div></div></div>
    </div>
  </div>
}

const AllOrdersView = ({ orders, filtered, technicians, branches, query, setQuery, status, setStatus, technicianId, setTechnicianId, branch, setBranch, hasFilters, clearFilters, onCreate, onOpenOrder }) => <div className="space-y-5">
  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="eyebrow">Admin workspace · order register</p><h2 className="mt-1 font-display text-[25px] font-bold tracking-[-0.05em] text-[#1a2b23]">All service orders</h2><p className="mt-1 text-[12px] text-[#77857d]">Search, filter, and open any customer workflow.</p></div><button onClick={onCreate} className="primary-button w-fit"><Plus size={15} /> New service order</button></div>
  <section className="panel overflow-hidden">
    <div className="border-b border-[#e5ebe5] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><SectionHeading eyebrow="Order register" title={`${filtered.length} of ${orders.length} orders`} description="Select a row to inspect its workflow and activity trail" />{hasFilters && <button onClick={clearFilters} className="soft-button min-h-9"><X size={13} /> Clear filters</button>}</div>
      <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-[minmax(260px,1fr)_170px_190px_170px]">
        <label className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#95a29a]" size={14} /><input value={query} onChange={(event) => setQuery(event.target.value)} className="field-input pl-9" placeholder="Order, customer, phone, service..." /></label>
        <FilterSelect value={status} onChange={setStatus} label="All statuses" options={statuses.map((value) => [value, value])} />
        <FilterSelect value={technicianId} onChange={setTechnicianId} label="All technicians" options={technicians.map((technician) => [technician.id, technician.name])} />
        <FilterSelect value={branch} onChange={setBranch} label="All branches" options={branches.map((value) => [value, value])} />
      </div>
    </div>
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full min-w-[1040px] border-collapse text-left">
        <thead className="bg-[#f7faf7] text-[9px] font-bold uppercase tracking-[0.14em] text-[#8d9a92]"><tr><TableHead>Order</TableHead><TableHead>Customer</TableHead><TableHead>Service</TableHead><TableHead>Technician</TableHead><TableHead>Branch</TableHead><TableHead>Schedule</TableHead><TableHead align="right">Amount</TableHead><TableHead>Status</TableHead><th className="w-10 px-3 py-3" /></tr></thead>
        <tbody className="divide-y divide-[#edf1ed]">{filtered.map((order) => <OrderTableRow key={order.id} order={order} onOpen={() => onOpenOrder(order.id)} />)}</tbody>
      </table>
      {!filtered.length && <EmptyOrders filtered />}
    </div>
    <div className="space-y-2 p-3 md:hidden">{filtered.length ? filtered.map((order) => <MobileOrderCard key={order.id} order={order} onOpen={() => onOpenOrder(order.id)} />) : <EmptyOrders filtered />}</div>
  </section>
</div>

const OrderTableRow = ({ order, onOpen }) => <tr onClick={onOpen} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen() } }} role="button" tabIndex={0} className="cursor-pointer text-[11px] text-[#596b61] outline-none transition hover:bg-[#f8fbf8] focus:bg-[#f2f8f3]">
  <td className="px-4 py-3.5"><p className="font-mono text-[10px] font-bold text-[#426653]">{order.id}</p><p className="mt-1 text-[9px] text-[#9aa69f]">{formatShortDate(order.createdAt)}</p></td>
  <td className="max-w-[190px] px-4 py-3.5"><p className="truncate font-bold text-[#334d40]">{order.customerName}</p><p className="mt-1 truncate text-[9px] text-[#96a199]">{order.phone}</p></td>
  <td className="max-w-[150px] px-4 py-3.5"><p className="truncate font-bold">{order.serviceType}</p></td>
  <td className="max-w-[130px] px-4 py-3.5"><p className={`truncate font-bold ${order.assignedTechnician ? 'text-[#52685c]' : 'text-[#a66f24]'}`}>{order.assignedTechnician || 'Unassigned'}</p></td>
  <td className="max-w-[120px] px-4 py-3.5"><p className="truncate">{order.branch || '—'}</p></td>
  <td className="px-4 py-3.5"><p className="font-bold">{formatSchedule(order.scheduledDate)}</p></td>
  <td className="px-4 py-3.5 text-right font-bold text-[#334d40]">{formatMoney(order.quotedPrice)}</td>
  <td className="px-4 py-3.5"><StatusBadge status={order.status} compact /></td>
  <td className="px-3 py-3.5"><ChevronRight size={15} className="text-[#abb6af]" /></td>
</tr>

const MobileOrderCard = ({ order, onOpen }) => <button onClick={onOpen} className="w-full rounded-xl border border-[#e1e9e2] bg-white p-3.5 text-left transition hover:border-[#b8d6c1]">
  <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-mono text-[10px] font-bold text-[#668074]">{order.id}</p><p className="mt-1 truncate text-[13px] font-bold text-[#334d40]">{order.customerName}</p></div><StatusBadge status={order.status} compact /></div>
  <div className="mt-3 grid grid-cols-2 gap-2 text-[10px] text-[#75847c]"><MobileDetail label="Service" value={order.serviceType} /><MobileDetail label="Technician" value={order.assignedTechnician || 'Unassigned'} /><MobileDetail label="Schedule" value={formatSchedule(order.scheduledDate)} /><MobileDetail label="Quoted" value={formatMoney(order.quotedPrice)} /></div>
</button>

const WorkflowHealth = ({ orders }) => <div className="panel p-5"><SectionHeading eyebrow="At a glance" title="Workflow health" description="Where orders are sitting right now" /><div className="space-y-4">{['New', 'Assigned', 'In Progress', 'Job Done'].map((label) => { const count = orders.filter((order) => order.status === label).length; const colors = { New: '#9aa8a0', Assigned: '#d0923c', 'In Progress': '#347ba0', 'Job Done': '#398d68' }; const width = count && orders.length ? Math.max(7, (count / orders.length) * 100) : 0; return <div key={label}><div className="mb-1.5 flex items-center justify-between"><span className="flex items-center gap-2 text-[11px] font-bold text-[#62736a]"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: colors[label] }} />{label}</span><span className="text-[11px] font-bold text-[#40564a]">{count}</span></div><div className="h-2 overflow-hidden rounded-full bg-[#edf2ee]"><div className="h-full rounded-full" style={{ width: `${width}%`, backgroundColor: colors[label] }} /></div></div> })}</div></div>

const CreateOrderLanding = ({ onCreate }) => <div className="flex min-h-[480px] items-center justify-center"><div className="max-w-md text-center"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e6f3e9] text-[#3b8061]"><Plus size={25} /></span><p className="eyebrow mt-5">Admin portal · order intake</p><h2 className="mt-2 font-display text-[28px] font-bold tracking-[-0.05em] text-[#1a2b23]">Start with the customer brief</h2><p className="mt-2 text-[13px] leading-6 text-[#78867e]">Create a service order, assign a technician, and send the job details over WhatsApp in one flow.</p><button onClick={onCreate} className="primary-button mt-5"><Plus size={15} /> Open order form</button></div></div>
const FilterSelect = ({ value, onChange, label, options }) => <label className="relative"><Filter className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#95a29a]" size={13} /><select value={value} onChange={(event) => onChange(event.target.value)} className="field-input appearance-none pl-8 text-[11px] font-bold"><option value="">{label}</option>{options.map(([optionValue, optionLabel]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>)}</select></label>
const TableHead = ({ children, align = 'left' }) => <th className={`px-4 py-3 ${align === 'right' ? 'text-right' : ''}`}>{children}</th>
const MobileDetail = ({ label, value }) => <div className="min-w-0 rounded-lg bg-[#f7faf7] px-2.5 py-2"><p className="text-[8px] font-bold uppercase tracking-[0.12em] text-[#a0aaa4]">{label}</p><p className="mt-1 truncate font-bold text-[#53675b]">{value}</p></div>
const EmptyOrders = ({ filtered = false }) => <div className="p-10 text-center text-sm text-[#87958c]">{filtered ? 'No orders match the current filters.' : 'No service orders are available.'}</div>
const formatMoney = (value) => `RM ${Number(value || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const formatSchedule = (value) => value ? formatMytDateOnly(value, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Unscheduled'
const formatShortDate = (value) => value ? formatMytInstant(value, { day: 'numeric', month: 'short' }) : 'Unknown'
