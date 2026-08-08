import { BarChart3, BriefcaseBusiness, ClipboardList, FilePlus2, LayoutDashboard, LogOut, MessageSquareText, RotateCcw, Settings2, ShieldCheck, Sparkles, UsersRound, X } from 'lucide-react'
import { Avatar } from './ui'

const ROLE_LABELS = { admin: 'Admin workspace', technician: 'Field workspace', manager: 'Manager workspace' }

const navByRole = {
  admin: [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'orders', label: 'All orders', icon: ClipboardList },
    { id: 'create', label: 'New service order', icon: FilePlus2 },
  ],
  technician: [
    { id: 'overview', label: 'My workday', icon: BriefcaseBusiness },
  ],
  manager: [
    { id: 'overview', label: 'Review queue', icon: ShieldCheck },
    { id: 'dashboard', label: 'KPI dashboard', icon: BarChart3 },
    { id: 'ai', label: 'Operations AI', icon: Sparkles },
  ],
}

export const Sidebar = ({ role, activeView, onNavigate, technician, technicians = [], reviewCount = 0, onRoleChange, onReset, onSignOut, demoMode = true, mobileOpen, onClose }) => {
  const navItems = navByRole[role]
  return (
    <>
      {mobileOpen && <button aria-label="Close menu" onClick={onClose} className="fixed inset-0 z-30 bg-[#14251e]/40 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[246px] flex-col bg-[#18352d] px-4 py-5 text-white transition-transform lg:static lg:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between px-2">
          <button onClick={() => onNavigate('overview')} className="flex items-center gap-2.5 text-left">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-[13px] bg-[#dbeaa8] text-[#18352d]">
              <span className="absolute h-4 w-4 rounded-full border-[3px] border-[#18352d] border-r-transparent" />
              <span className="absolute h-1 w-1 translate-x-1.5 -translate-y-2 rounded-full bg-[#18352d]" />
            </span>
            <span>
              <span className="block font-display text-[14px] font-bold tracking-[-0.02em]">Sejuk Sejuk</span>
              <span className="block text-[9px] font-bold uppercase tracking-[0.16em] text-[#93b4a5]">Operations</span>
            </span>
          </button>
          <button onClick={onClose} className="rounded-lg p-1 text-[#9ab6aa] hover:bg-white/10 lg:hidden"><X size={18} /></button>
        </div>

        <div className="mt-8 px-2">
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#719586]">Workspace</p>
          <p className="mt-1 text-[12px] font-medium text-[#d7e5dd]">{ROLE_LABELS[role]}</p>
        </div>

        <nav className="mt-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const active = activeView === item.id
            return (
              <button
                key={item.id}
                onClick={() => { onNavigate(item.id); onClose?.() }}
                className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[12px] font-bold transition ${active ? 'bg-[#dcebab] text-[#18352d]' : 'text-[#a9c2b6] hover:bg-white/8 hover:text-white'}`}
              >
                <Icon size={16} strokeWidth={active ? 2.5 : 2} />
                {item.label}
                {item.id === 'overview' && role === 'manager' && reviewCount > 0 && <span className="ml-auto rounded-full bg-[#f4ba71] px-1.5 py-0.5 text-[9px] text-[#5b3d17]">{reviewCount}</span>}
              </button>
            )
          })}
        </nav>

        <div className="mt-auto space-y-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="flex items-center gap-2.5">
              <Avatar initials={role === 'technician' ? technician?.initials : role === 'manager' ? 'MT' : 'MA'} color={role === 'technician' ? technician?.color : '#7b9d89'} />
              <div className="min-w-0">
                <p className="truncate text-[12px] font-bold">{role === 'technician' ? technician?.name : role === 'manager' ? 'Maya Tan' : 'Maya Admin'}</p>
                <p className="mt-0.5 text-[10px] text-[#91b1a3]">{role === 'technician' ? 'Field technician' : role === 'manager' ? 'Operations manager' : 'Operations admin'}</p>
              </div>
            </div>
            {demoMode && <>
              <label className="mt-3 block text-[9px] font-bold uppercase tracking-[0.15em] text-[#769687]">Switch demo role</label>
              <select value={role} onChange={(event) => onRoleChange(event.target.value)} className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#24483d] px-2.5 py-2 text-[11px] font-bold text-white outline-none">
                <option value="admin">Admin</option>
                <option value="technician">Technician</option>
                <option value="manager">Manager</option>
              </select>
              {role === 'technician' && <select value={technician?.id || ''} onChange={(event) => onRoleChange('technician', event.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#24483d] px-2.5 py-2 text-[11px] font-bold text-white outline-none">
                {technicians.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>}
            </>}
          </div>
          {demoMode && <button onClick={onReset} className="flex w-full items-center gap-2 px-2 text-[11px] font-bold text-[#87a699] transition hover:text-white"><RotateCcw size={13} /> Reset demo data</button>}
          {onSignOut && <button onClick={onSignOut} className="flex w-full items-center gap-2 px-2 text-[11px] font-bold text-[#87a699] transition hover:text-white"><LogOut size={13} /> Sign out</button>}
          <div className="flex items-center gap-2 px-2 text-[10px] text-[#789589]"><Settings2 size={13} /> {demoMode ? 'Demo mode' : 'Authenticated session'}</div>
        </div>
      </aside>
    </>
  )
}
