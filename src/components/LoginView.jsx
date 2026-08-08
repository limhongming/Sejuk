import { useState } from 'react'
import { ArrowRight, KeyRound, LoaderCircle, ShieldCheck } from 'lucide-react'

const demoAccounts = [
  ['admin@sejuk.local', 'Admin'],
  ['manager@sejuk.local', 'Manager'],
  ['ali@sejuk.local', 'Technician · Ali'],
  ['john@sejuk.local', 'Technician · John'],
  ['bala@sejuk.local', 'Technician · Bala'],
  ['yusoff@sejuk.local', 'Technician · Yusoff'],
]

export const LoginView = ({ onSignIn }) => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    const result = await onSignIn(email, password)
    if (result?.error) setError(result.error.message || 'Authentication failed.')
    setLoading(false)
  }

  return <div className="flex min-h-screen items-center justify-center bg-[#f5f7f3] px-4 py-8">
    <div className="grid w-full max-w-[880px] overflow-hidden rounded-[28px] border border-[#dce7dd] bg-white shadow-soft md:grid-cols-[0.9fr_1.1fr]">
      <div className="relative hidden overflow-hidden bg-[#18352d] p-8 text-white md:block">
        <div className="absolute -right-16 -top-20 h-56 w-56 rounded-full border-[30px] border-[#9bc795]/15" />
        <div className="absolute -bottom-16 -left-10 h-44 w-44 rounded-full border-[24px] border-[#dbeaa8]/10" />
        <div className="relative">
          <span className="flex h-10 w-10 items-center justify-center rounded-[13px] bg-[#dbeaa8] text-[#18352d]"><ShieldCheck size={21} /></span>
          <p className="mt-8 font-display text-[28px] font-bold leading-tight tracking-[-0.05em]">Keep every service handoff clear.</p>
          <p className="mt-3 max-w-xs text-[12px] leading-5 text-[#b9d5c6]">Sejuk Sejuk Operations connects the desk, field team, and review queue in one traceable workspace.</p>
          <div className="mt-12 space-y-3 text-[11px] font-bold text-[#b9d5c6]"><Feature>Role-based workspace</Feature><Feature>Supabase-secured data</Feature><Feature>Audit-ready operations</Feature></div>
        </div>
      </div>
      <form onSubmit={submit} className="p-6 sm:p-9">
        <p className="eyebrow">Sejuk Sejuk Service</p>
        <h1 className="mt-2 font-display text-[27px] font-bold tracking-[-0.05em] text-[#1a3428]">Welcome back</h1>
        <p className="mt-2 text-[12px] leading-5 text-[#7d8b83]">Sign in with a provisioned operations account.</p>
        {error && <div className="mt-5 rounded-xl border border-[#f0c5b9] bg-[#fff3ef] px-3.5 py-3 text-[11px] font-bold text-[#a14e38]">{error}</div>}
        <div className="mt-6 space-y-4">
          <label className="block"><span className="field-label">Demo identity</span><select value={email} onChange={(event) => setEmail(event.target.value)} className="field-input"><option value="">Choose an account</option>{demoAccounts.map(([value, label]) => <option key={value} value={value}>{label} · {value}</option>)}</select></label>
          <label className="block"><span className="field-label">Email</span><input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="field-input" placeholder="name@sejuk.local" /></label>
          <label className="block"><span className="field-label">Password</span><span className="relative block"><KeyRound className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#89968e]" size={15} /><input type="password" required minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} className="field-input pl-9" placeholder="Enter the shared demo password" /></span></label>
        </div>
        <button type="submit" disabled={loading} className="primary-button mt-6 min-h-11 w-full">{loading ? <LoaderCircle size={15} className="animate-spin" /> : <ArrowRight size={15} />} {loading ? 'Signing in...' : 'Sign in'}</button>
        <p className="mt-4 text-center text-[10px] leading-4 text-[#94a098]">Demo accounts are provisioned with <code>npm run seed:auth</code>. The shared password stays in your local environment file.</p>
      </form>
    </div>
  </div>
}

const Feature = ({ children }) => <div className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#dbeaa8]" /> {children}</div>
