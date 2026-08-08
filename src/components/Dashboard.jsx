import { useState } from 'react'
import { Activity, ArrowDownRight, ArrowUpRight, CalendarDays, ChevronDown, CircleDollarSign, ClipboardCheck, Clock3, UsersRound } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { addDateOnlyDays, formatMytDateOnly, isInstantInRange, mytPeriodRange, mytStartOfDate } from '../lib/myt'
import { Avatar, MetricCard, MiniProgress, SectionHeading, StatusBadge } from './ui'

export const Dashboard = ({ orders, technicians }) => {
  const [period, setPeriod] = useState('This week')
  const range = getPeriodRange(period)
  const completed = orders.filter((order) => isCompleted(order) && isInstantInRange(order.serviceRecord.completedAt, range))
  const totalRevenue = completed.reduce((sum, order) => sum + Number(order.serviceRecord.finalAmount || 0), 0)
  const pending = orders.filter((order) => ['New', 'Assigned', 'In Progress'].includes(order.status)).length
  const rescheduled = orders.reduce((count, order) => count + (order.audit || []).filter((event) => event.action === 'rescheduled' && isInstantInRange(event.createdAt, range)).length, 0)
  const leaderboard = (technicians || []).map((tech) => {
    const techOrders = completed.filter((order) => order.serviceRecord.technicianId === tech.id || order.serviceRecord.technicianName === tech.name)
    return { ...tech, jobs: techOrders.length, revenue: techOrders.reduce((sum, order) => sum + Number(order.serviceRecord.finalAmount || 0), 0) }
  }).sort((a, b) => b.jobs - a.jobs || b.revenue - a.revenue)
  const maxJobs = Math.max(...leaderboard.map((tech) => tech.jobs), 1)
  const byStatus = ['New', 'Assigned', 'In Progress', 'Job Done', 'Reviewed', 'Closed'].map((status) => ({ name: status, value: orders.filter((order) => order.status === status).length })).filter((item) => item.value)
  const statusColors = ['#8aa197', '#d0923c', '#347ba0', '#398d68', '#7562ac', '#6d7b75']
  const trend = buildTrend(orders, period, range)

  return <div className="space-y-6">
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="eyebrow">Manager workspace · performance</p><h2 className="mt-1 font-display text-[25px] font-bold tracking-[-0.05em] text-[#1a2b23]">Team pulse</h2><p className="mt-1 text-[12px] text-[#77857d]">A quick read on jobs, revenue, and field capacity.</p></div><label className="relative w-fit"><span className="sr-only">Period</span><CalendarDays className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#718279]" size={14} /><select value={period} onChange={(event) => setPeriod(event.target.value)} className="field-input min-h-10 w-[150px] appearance-none pl-9 pr-8 text-[11px] font-bold"><option>This week</option><option>Last week</option><option>This month</option></select><ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#718279]" size={13} /></label></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><MetricCard label="Completed jobs" value={completed.length} detail={range.label} icon={ClipboardCheck} accent="green" /><MetricCard label="Collected value" value={`RM ${totalRevenue.toLocaleString()}`} detail={range.label} icon={CircleDollarSign} accent="amber" /><MetricCard label="Open work" value={pending} detail="Needs a next action" icon={Clock3} accent="blue" /><MetricCard label="Reschedules" value={rescheduled} detail={range.label} icon={Activity} accent="purple" /></div>
    <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
      <div className="panel p-5"><SectionHeading eyebrow="Flow over time" title="Completed jobs" description={period === 'This month' ? 'Weekly view for the selected month' : 'Daily view for the selected week'} action={<span className="flex items-center gap-1 text-[10px] font-bold text-[#39805e]"><ArrowUpRight size={13} /> {range.label}</span>} /><div className="h-[245px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={trend} margin={{ top: 8, right: 6, bottom: 0, left: -20 }}><CartesianGrid stroke="#edf1ed" vertical={false} /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#8a9990', fontSize: 10, fontWeight: 600 }} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#a0aaa4', fontSize: 10 }} /><Tooltip cursor={{ fill: '#f4f8f4' }} content={<ChartTooltip />} /><Bar dataKey="jobs" radius={[6, 6, 2, 2]} fill="#4a9475" barSize={26} /></BarChart></ResponsiveContainer></div></div>
      <div className="panel p-5"><SectionHeading eyebrow="Current pipeline" title="Order status" description="Every active service order" /><div className="h-[185px] w-full"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={byStatus} dataKey="value" nameKey="name" innerRadius={53} outerRadius={76} paddingAngle={3} stroke="none">{byStatus.map((entry, index) => <Cell key={entry.name} fill={statusColors[index % statusColors.length]} />)}</Pie><Tooltip content={<ChartTooltip />} /></PieChart></ResponsiveContainer></div><div className="mt-1 space-y-2">{byStatus.map((item, index) => <div key={item.name} className="flex items-center justify-between text-[11px]"><span className="flex items-center gap-2 text-[#687970]"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: statusColors[index % statusColors.length] }} />{item.name}</span><span className="font-bold text-[#40564a]">{item.value}</span></div>)}</div></div>
    </div>
    <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
      <div className="panel p-5"><SectionHeading eyebrow="Field team" title="Technician leaderboard" description={`Ranked by completed service jobs · ${period}`} action={<UsersRound size={16} className="text-[#7b8c82]" />} /><div className="space-y-4">{leaderboard.map((tech, index) => <div key={tech.id} className="flex items-center gap-3"><span className="w-4 text-center font-display text-[13px] font-bold text-[#a3aea7]">{index + 1}</span><Avatar initials={tech.initials} color={tech.color} size="sm" /><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-3"><span className="text-[12px] font-bold text-[#40564a]">{tech.name}</span><span className="text-[11px] font-bold text-[#718178]">{tech.jobs} jobs · RM {tech.revenue.toLocaleString()}</span></div><div className="mt-2"><MiniProgress value={tech.jobs} max={maxJobs} color={index === 0 ? '#d49545' : tech.color} /></div></div>{index === 0 && <span className="rounded-full bg-[#fff1d9] px-2 py-1 text-[9px] font-bold text-[#94651c]">Top</span>}</div>)}</div></div>
      <div className="panel p-5"><SectionHeading eyebrow="Attention needed" title="Open work queue" description="Jobs with a pending next step" action={<ArrowDownRight size={16} className="text-[#b56d4f]" />} /><div className="divide-y divide-[#edf1ed]">{orders.filter((order) => ['New', 'Assigned', 'In Progress', 'Job Done'].includes(order.status)).slice(0, 5).map((order) => <div key={order.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"><span className="min-w-0 flex-1"><span className="block font-mono text-[10px] font-bold text-[#99a59e]">{order.id}</span><span className="mt-0.5 block truncate text-[12px] font-bold text-[#40564a]">{order.customerName}</span></span><StatusBadge status={order.status} compact /></div>)}</div></div>
    </div>
  </div>
}

const isCompleted = (order) => Boolean(order.serviceRecord && ['Job Done', 'Reviewed', 'Closed'].includes(order.status))

const getPeriodRange = (period) => mytPeriodRange({ 'This week': 'this_week', 'Last week': 'last_week', 'This month': 'this_month' }[period])

const buildTrend = (orders, period, range) => {
  const buckets = []
  const daysPerBucket = period === 'This month' ? 7 : 1
  const maxBuckets = period === 'This month' ? 5 : 7
  for (let index = 0; index < maxBuckets; index += 1) {
    const startDate = addDateOnlyDays(range.startDate, index * daysPerBucket)
    const start = mytStartOfDate(startDate)
    if (start >= range.endExclusive) break
    const fullEnd = mytStartOfDate(addDateOnlyDays(startDate, daysPerBucket))
    buckets.push({
      label: period === 'This month' ? `W${index + 1}` : formatMytDateOnly(startDate, { weekday: 'short' }),
      start,
      endExclusive: new Date(Math.min(fullEnd.getTime(), range.endExclusive.getTime())),
    })
  }
  return buckets.map((bucket) => ({ label: bucket.label, jobs: orders.filter((order) => isCompleted(order) && isInstantInRange(order.serviceRecord.completedAt, bucket)).length }))
}

const ChartTooltip = ({ active, payload, label }) => active && payload?.length ? <div className="rounded-xl border border-[#e2e9e2] bg-white px-3 py-2 shadow-soft"><p className="text-[10px] font-bold text-[#87958c]">{label || payload[0].name}</p><p className="mt-1 text-[12px] font-bold text-[#315c48]">{payload[0].value} jobs</p></div> : null
