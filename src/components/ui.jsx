import { ArrowUpRight, Check, ChevronRight, Clock3, FileText, Image as ImageIcon, MoreHorizontal, Play, Wrench } from 'lucide-react'

export const STATUS_STYLES = {
  New: { dot: '#8aa197', text: '#52655b', bg: '#edf2ef' },
  Assigned: { dot: '#d0923c', text: '#8b5b1d', bg: '#fff4df' },
  'In Progress': { dot: '#347ba0', text: '#21627f', bg: '#e6f2f8' },
  'Job Done': { dot: '#398d68', text: '#23704e', bg: '#e6f5eb' },
  Reviewed: { dot: '#7562ac', text: '#59478e', bg: '#eeeafd' },
  Closed: { dot: '#6d7b75', text: '#53615b', bg: '#edf0ee' },
}

export const StatusBadge = ({ status, compact = false }) => {
  const style = STATUS_STYLES[status] || STATUS_STYLES.New
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-bold ${compact ? 'px-2 py-1 text-[10px]' : 'px-2.5 py-1.5 text-[11px]'}`}
      style={{ backgroundColor: style.bg, color: style.text }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: style.dot }} />
      {status}
    </span>
  )
}

export const Avatar = ({ initials, color = '#296b5b', size = 'md' }) => {
  const sizes = { sm: 'h-7 w-7 text-[9px]', md: 'h-9 w-9 text-[10px]', lg: 'h-11 w-11 text-xs' }
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-xl font-bold text-white ${sizes[size] || sizes.md}`} style={{ backgroundColor: color }}>
      {initials}
    </span>
  )
}

export const MetricCard = ({ label, value, detail, icon: Icon, accent = 'green', action }) => {
  const accents = {
    green: { bg: '#e7f4e9', icon: '#287453', value: '#173e31' },
    amber: { bg: '#fff1d6', icon: '#9a6b22', value: '#5f431a' },
    blue: { bg: '#e4f1f5', icon: '#2a7183', value: '#164c5c' },
    purple: { bg: '#eeeafa', icon: '#66549a', value: '#443773' },
  }
  const tone = accents[accent] || accents.green
  return (
    <div className="panel min-w-0 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">{label}</p>
          <p className="mt-2 font-display text-[27px] font-bold tracking-[-0.04em]" style={{ color: tone.value }}>{value}</p>
          {detail && <p className="mt-1 text-[11px] text-[#7b8981]">{detail}</p>}
        </div>
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: tone.bg, color: tone.icon }}>
          <Icon size={17} strokeWidth={2.3} />
        </span>
      </div>
      {action && <div className="mt-3 border-t border-[#edf1ed] pt-3">{action}</div>}
    </div>
  )
}

export const SectionHeading = ({ eyebrow, title, description, action }) => (
  <div className="mb-4 flex items-end justify-between gap-4">
    <div>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 className="mt-1 font-display text-[20px] font-bold tracking-[-0.035em] text-[#1a2b23]">{title}</h2>
      {description && <p className="mt-1 text-[12px] text-[#77857d]">{description}</p>}
    </div>
    {action}
  </div>
)

export const EmptyState = ({ icon: Icon = Wrench, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#d7e2da] bg-[#fbfdfb] px-6 py-12 text-center">
    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e9f3eb] text-[#3d8065]"><Icon size={21} /></span>
    <p className="mt-4 text-sm font-bold text-[#344a3f]">{title}</p>
    {description && <p className="mt-1 max-w-xs text-xs leading-5 text-[#7f8c84]">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
)

export const MiniProgress = ({ value, max, color = '#30755c' }) => {
  const width = max ? Math.min(100, (value / max) * 100) : 0
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#edf1ed]">
      <div className="h-full rounded-full transition-all" style={{ width: `${width}%`, backgroundColor: color }} />
    </div>
  )
}

export const FileIcon = ({ type }) => {
  if (type === 'photo') return <ImageIcon size={15} />
  return <FileText size={15} />
}

export const OrderRow = ({ order, tech, onClick, mobile = false }) => (
  <button onClick={onClick} className={`group flex w-full items-center text-left transition hover:bg-[#f8fbf8] ${mobile ? 'gap-3 px-3 py-3.5' : 'gap-4 px-4 py-3.5'}`}>
    <span className="min-w-0 flex-1">
      <span className="flex items-center gap-2">
        <span className="font-mono text-[11px] font-bold text-[#52665b]">{order.id}</span>
        <StatusBadge status={order.status} compact />
      </span>
      <span className="mt-1 block truncate text-[13px] font-bold text-[#20332a]">{order.customerName}</span>
      <span className="mt-0.5 block truncate text-[11px] text-[#7b8981]">{order.serviceType} · {order.branch}</span>
    </span>
    {!mobile && (
      <span className="hidden min-w-[120px] text-left md:block">
        <span className="block text-[11px] text-[#99a59e]">Assigned to</span>
        <span className="mt-1 flex items-center gap-2 text-[12px] font-bold text-[#51625a]">
          {tech ? <Avatar initials={tech.initials} color={tech.color} size="sm" /> : <span className="text-[#a2ada6]">Unassigned</span>}
          {tech?.name}
        </span>
      </span>
    )}
    <span className="hidden min-w-[86px] text-right sm:block">
      <span className="block text-[11px] text-[#99a59e]">Amount</span>
      <span className="mt-1 block text-[12px] font-bold text-[#395348]">RM {(order.serviceRecord?.finalAmount || order.quotedPrice).toLocaleString()}</span>
    </span>
    <ChevronRight size={16} className="shrink-0 text-[#b6c2ba] transition group-hover:translate-x-0.5 group-hover:text-[#4a846d]" />
  </button>
)

export const ActivityIcon = ({ action }) => {
  const icons = { completed: Check, started: Play, assigned: ArrowUpRight, created: FileText, reviewed: Check, closed: Check, rescheduled: Clock3 }
  const Icon = icons[action] || MoreHorizontal
  return <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#eaf3ec] text-[#3d8065]"><Icon size={13} /></span>
}
