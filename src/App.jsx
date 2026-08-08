import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Bell, LogOut, Menu, RefreshCw, Search, TriangleAlert, UserRound, Wifi } from 'lucide-react'
import { AdminView } from './components/AdminView'
import { LoginView } from './components/LoginView'
import { ManagerView } from './components/ManagerView'
import { OrderDrawer } from './components/OrderDrawer'
import { OrderForm } from './components/OrderForm'
import { Sidebar } from './components/Sidebar'
import { TechnicianView } from './components/TechnicianView'
import { Avatar } from './components/ui'
import { useOperationsStore } from './hooks/useOperationsStore'
import { useAuth } from './hooks/useAuth'
import { dataMode } from './lib/supabase'

const AIQuery = lazy(() => import('./components/AIQuery').then((module) => ({ default: module.AIQuery })))
const Dashboard = lazy(() => import('./components/Dashboard').then((module) => ({ default: module.Dashboard })))

const roleLabel = { admin: 'Admin', technician: 'Technician', manager: 'Manager' }
const viewTitles = {
  admin: { overview: ['Operations overview', 'Today\'s dispatch picture'], orders: ['All service orders', 'Search and manage the workflow'], create: ['New service order', 'Create a clean handoff'] },
  technician: { overview: ['My workday', 'Assigned service visits'] },
  manager: { overview: ['Review queue', 'Completed work waiting for approval'], dashboard: ['KPI dashboard', 'Weekly team performance'], ai: ['Operations AI', 'Ask questions against controlled service data'] },
}

function App() {
  const auth = useAuth()
  const store = useOperationsStore({ authEnabled: auth.enabled, session: auth.session })
  const [role, setRole] = useState(() => localStorage.getItem('ss_role') || 'admin')
  const [technicianId, setTechnicianId] = useState(() => localStorage.getItem('ss_technician') || 'tech-ali')
  const [activeView, setActiveView] = useState('overview')
  const [selectedOrderId, setSelectedOrderId] = useState(null)
  const [orderFormOpen, setOrderFormOpen] = useState(false)
  const [createdOrder, setCreatedOrder] = useState(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [toast, setToast] = useState('')

  const technician = store.technicians.find((item) => item.id === technicianId) || store.technicians[0]
  const selectedOrder = store.orders.find((order) => order.id === selectedOrderId)
  const title = viewTitles[role][activeView] || viewTitles[role].overview
  const reviewCount = store.orders.filter((order) => order.status === 'Job Done').length
  const supabaseSyncError = dataMode === 'supabase' && Boolean(store.syncError)
  const supabaseSyncing = dataMode === 'supabase' && ['idle', 'loading'].includes(store.syncStatus)
  const supabaseInitialSyncing = supabaseSyncing && store.orders.length === 0
  const dataStatus = dataMode === 'supabase' ? supabaseSyncError ? 'Supabase sync issue' : supabaseSyncing ? 'Syncing...' : 'Supabase ready' : 'Local demo'

  const accountRole = auth.profile?.role || auth.session?.user?.app_metadata?.role
  const accountTechnicianId = auth.profile?.technician_id

  useEffect(() => {
    if (['admin', 'technician', 'manager'].includes(accountRole)) {
      setRole(accountRole)
      setActiveView('overview')
      setSelectedOrderId(null)
    }
  }, [accountRole])

  useEffect(() => {
    if (accountRole === 'technician' && accountTechnicianId) setTechnicianId(accountTechnicianId)
  }, [accountRole, accountTechnicianId])

  useEffect(() => {
    localStorage.setItem('ss_role', role)
    if (role === 'technician' && technician?.id) localStorage.setItem('ss_technician', technician.id)
  }, [role, technicianId, technician?.id])

  useEffect(() => {
    if (store.syncError) notify(store.syncError)
  }, [store.syncError])

  const notify = (message) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 3400)
  }

  const changeRole = (nextRole, nextTechnicianId) => {
    if (auth.enabled) return
    setRole(nextRole)
    if (nextTechnicianId) setTechnicianId(nextTechnicianId)
    setActiveView('overview')
    setSelectedOrderId(null)
    setMobileOpen(false)
  }

  const openCreate = () => {
    setCreatedOrder(null)
    setOrderFormOpen(true)
  }

  const handleCreate = async (form) => {
    try {
      const order = await store.createOrder(form)
      setCreatedOrder(order)
      notify(`${order.id} created${order.assignedTechnician ? ` and assigned to ${order.assignedTechnician}` : ''}`)
      return order
    } catch (error) {
      notify(error.message || 'Could not create the order.')
      return null
    }
  }

  const handleStart = async (orderId) => {
    try {
      await store.startJob(orderId, technician.id)
      notify('Job started. The completion form is ready.')
      return true
    } catch (error) {
      notify(error.message || 'Could not start the job.')
      return false
    }
  }

  const handleComplete = async (orderId, techId, payload) => {
    try {
      await store.completeJob(orderId, techId, payload)
      notify('Job marked as done. Manager review has been notified.')
      return true
    } catch (error) {
      notify(error.message || 'Could not complete the job.')
      return false
    }
  }

  const handleAssign = async (orderId, techId, scheduledDate) => {
    const assigned = store.technicians.find((item) => item.id === techId)
    try {
      await store.assignOrder(orderId, techId, scheduledDate)
      notify(`${orderId} assigned to ${assigned?.name || 'technician'}.`)
      return true
    } catch (error) {
      notify(error.message || 'Could not dispatch the order.')
      return false
    }
  }

  const handleReview = async (orderId, notes) => {
    try {
      await store.reviewOrder(orderId, 'Maya Tan', notes)
      notify('Job approved and marked as reviewed.')
      return true
    } catch (error) {
      notify(error.message || 'Could not review the order.')
      return false
    }
  }

  const handleClose = async (orderId) => {
    try {
      await store.closeOrder(orderId, 'Maya Tan')
      notify('Order closed and ready for accounts.')
      return true
    } catch (error) {
      notify(error.message || 'Could not close the order.')
      return false
    }
  }

  const handleSearch = () => {
    setActiveView(role === 'admin' ? 'orders' : 'overview')
    notify(role === 'admin' ? 'Order search is ready.' : 'Use the workspace actions to find the next task.')
  }

  const handleNotifications = () => {
    if (role === 'manager' && reviewCount) notify(`${reviewCount} completed job${reviewCount === 1 ? '' : 's'} waiting for review.`)
    else notify('You are up to date.')
  }

  if (auth.enabled && auth.loading) return <LoadingView />
  if (auth.enabled && !auth.session) return <LoginView onSignIn={auth.signIn} />
  if (auth.enabled && !['admin', 'technician', 'manager'].includes(accountRole)) return <AccessDenied onSignOut={auth.signOut} />
  if (supabaseInitialSyncing) return <LoadingView />
  if (supabaseSyncError && store.orders.length === 0) return <DataSyncError message={store.syncError} onRetry={store.retrySync} onSignOut={auth.enabled ? auth.signOut : undefined} />

  return <div className="min-h-screen lg:flex">
    <Sidebar role={role} activeView={activeView} technician={technician} technicians={store.technicians} reviewCount={reviewCount} onNavigate={setActiveView} onRoleChange={changeRole} onReset={() => notify(store.resetDemo() ? 'Demo data restored.' : 'Reset is disabled while Supabase is connected.')} onSignOut={auth.enabled ? auth.signOut : undefined} demoMode={!auth.enabled} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-20 border-b border-[#e4ebe4] bg-[#f5f7f3]/90 backdrop-blur-xl">
        <div className="flex min-h-[74px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3"><button onClick={() => setMobileOpen(true)} className="soft-button h-9 min-h-9 w-9 p-0 lg:hidden"><Menu size={17} /></button><div className="min-w-0"><p className="hidden text-[10px] font-bold uppercase tracking-[0.16em] text-[#96a39b] sm:block">Sejuk Sejuk Service / {roleLabel[role]}</p><h1 className="truncate font-display text-[18px] font-bold tracking-[-0.04em] text-[#20382c] sm:text-[20px]">{title[0]}</h1></div></div>
          <div className="flex items-center gap-2 sm:gap-3"><button onClick={handleSearch} className="hidden items-center gap-2 rounded-xl border border-[#e1e9e1] bg-white px-3 py-2 text-[10px] font-bold text-[#718178] transition hover:border-[#bdd7c4] md:flex"><Search size={13} /><span>Search anything</span><kbd className="ml-3 rounded-md bg-[#f2f5f2] px-1.5 py-0.5 text-[9px] text-[#9aa59e]">⌘ K</kbd></button><div className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[10px] font-bold sm:flex ${supabaseSyncError ? 'bg-[#fff1d6] text-[#98671f]' : supabaseSyncing ? 'bg-[#e9f2f6] text-[#447487]' : 'bg-[#e9f5eb] text-[#43805c]'}`}><span className={`h-1.5 w-1.5 rounded-full ${supabaseSyncError ? 'bg-[#e29c4e]' : supabaseSyncing ? 'bg-[#4f8da5]' : 'bg-[#5cb679]'}`} /> {dataStatus}</div><button onClick={handleNotifications} aria-label="View notifications" className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#e1e9e1] bg-white text-[#6d7e74] transition hover:border-[#bdd7c4]"><Bell size={16} />{reviewCount > 0 && <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#e29c4e]" />}</button><div className="hidden h-8 w-px bg-[#dfe7df] sm:block" /><HeaderAccountMenu role={role} technician={technician} email={auth.session?.user?.email} onSignOut={auth.enabled ? auth.signOut : undefined} onError={notify} /></div>
        </div>
      </header>
      <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8"><div className="mx-auto max-w-[1370px]">{role === 'admin' && <AdminView orders={store.orders} technicians={store.technicians} activeView={activeView} onCreate={openCreate} onOpenOrder={setSelectedOrderId} onNavigate={setActiveView} />}{role === 'technician' && <TechnicianView orders={store.orders} technician={technician} onOpenOrder={setSelectedOrderId} />}{role === 'manager' && activeView === 'overview' && <ManagerView orders={store.orders} technicians={store.technicians} onOpenOrder={setSelectedOrderId} onDashboard={() => setActiveView('dashboard')} />}<Suspense fallback={<LoadingView />}>{role === 'manager' && activeView === 'dashboard' && <Dashboard orders={store.orders} technicians={store.technicians} />}{role === 'manager' && activeView === 'ai' && <AIQuery orders={store.orders} />}</Suspense></div></main>
    </div>
    {orderFormOpen && <OrderForm technicians={store.technicians} onSubmit={handleCreate} createdOrder={createdOrder} onClose={() => { setOrderFormOpen(false); setCreatedOrder(null) }} />}
    {selectedOrder && <OrderDrawer order={selectedOrder} role={role} technician={technician} technicians={store.technicians} onClose={() => setSelectedOrderId(null)} onStart={handleStart} onComplete={handleComplete} onReview={handleReview} onCloseOrder={handleClose} onAssign={handleAssign} />}
    {toast && <div className="fixed bottom-5 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-xl bg-[#18352d] px-4 py-3 text-[12px] font-bold text-white shadow-soft"><Wifi size={14} className="text-[#dbeaa8]" /> {toast}</div>}
  </div>
}

const HeaderAccountMenu = ({ role, technician, email, onSignOut, onError }) => {
  const [open, setOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const rootRef = useRef(null)
  const triggerRef = useRef(null)
  const name = role === 'technician' ? technician?.name || 'Field technician' : role === 'manager' ? 'Maya Tan' : 'Maya Admin'
  const initials = role === 'technician' ? technician?.initials || 'FT' : role === 'manager' ? 'MT' : 'MA'
  const color = role === 'technician' ? technician?.color : role === 'manager' ? '#7b649e' : '#4b8a70'

  useEffect(() => {
    if (!open) return undefined
    const dismissOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    const dismissWithKeyboard = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', dismissOutside)
    document.addEventListener('keydown', dismissWithKeyboard)
    return () => {
      document.removeEventListener('pointerdown', dismissOutside)
      document.removeEventListener('keydown', dismissWithKeyboard)
    }
  }, [open])

  const handleSignOut = async () => {
    if (!onSignOut || signingOut) return
    setSigningOut(true)
    const result = await onSignOut()
    if (result?.error) {
      onError(result.error.message || 'Could not sign out. Please try again.')
      setSigningOut(false)
      return
    }
    setOpen(false)
  }

  return <div ref={rootRef} className="relative">
    <button ref={triggerRef} type="button" onClick={() => setOpen((current) => !current)} aria-label={`Open account menu for ${name}`} aria-haspopup="dialog" aria-expanded={open} className="rounded-xl transition hover:ring-2 hover:ring-[#c9ddcf] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#579172] focus-visible:ring-offset-2">
      <Avatar initials={initials} color={color} size="sm" />
    </button>
    {open && <div role="dialog" aria-label="Account menu" className="absolute right-0 top-[calc(100%+0.7rem)] z-50 w-64 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[#dfe7df] bg-white shadow-[0_18px_50px_rgba(29,57,45,0.18)]">
      <div className="flex items-center gap-3 p-4"><Avatar initials={initials} color={color} /><div className="min-w-0 flex-1"><p className="truncate text-[12px] font-bold text-[#294438]">{name}</p><p className="mt-0.5 truncate text-[10px] text-[#849189]">{email || 'Local demo workspace'}</p></div></div>
      <div className="border-y border-[#edf1ed] bg-[#f8faf8] px-4 py-2.5"><p className="flex items-center gap-2 text-[10px] font-bold text-[#65776d]"><UserRound size={13} className="text-[#579172]" /> {roleLabel[role]} account</p></div>
      {onSignOut ? <div className="p-2"><button type="button" onClick={handleSignOut} disabled={signingOut} className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[11px] font-bold text-[#9c503d] transition hover:bg-[#fff2ee] disabled:cursor-wait disabled:opacity-60"><LogOut size={14} /> {signingOut ? 'Signing out...' : 'Sign out'}</button></div> : <p className="px-4 py-3 text-[10px] leading-4 text-[#839189]">Demo mode is active. Use the sidebar to switch workspaces.</p>}
    </div>}
  </div>
}

const LoadingView = () => <div className="panel flex min-h-[420px] items-center justify-center text-[12px] font-bold text-[#7b8981]">Loading workspace...</div>
const DataSyncError = ({ message, onRetry, onSignOut }) => <div className="flex min-h-screen items-center justify-center bg-[#f5f7f3] px-4"><div className="panel w-full max-w-md p-7 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff0dc] text-[#a66b22]"><TriangleAlert size={22} /></span><h1 className="mt-4 font-display text-[22px] font-bold text-[#294438]">Operations data could not load</h1><p className="mt-2 text-[12px] leading-5 text-[#78877f]">Your account is signed in, but the secured data request failed. No order totals are being shown until the request succeeds.</p><p className="mt-3 rounded-xl bg-[#f6f8f6] px-3 py-2 text-[10px] leading-4 text-[#7c8981]">{message}</p><div className="mt-5 flex flex-wrap justify-center gap-2"><button type="button" onClick={onRetry} className="primary-button"><RefreshCw size={14} /> Retry data</button>{onSignOut && <button type="button" onClick={onSignOut} className="soft-button"><LogOut size={14} /> Sign out</button>}</div></div></div>
const AccessDenied = ({ onSignOut }) => <div className="flex min-h-screen items-center justify-center bg-[#f5f7f3] px-4"><div className="panel max-w-md p-7 text-center"><h1 className="font-display text-[22px] font-bold text-[#294438]">Account access is not configured</h1><p className="mt-2 text-[12px] leading-5 text-[#78877f]">This account needs an approved role and profile mapping before it can use the operations workspace.</p><button onClick={onSignOut} className="primary-button mt-5">Sign out</button></div></div>

export default App
