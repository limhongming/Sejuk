import { useEffect, useState } from 'react'
import { AlertTriangle, Bot, ChevronRight, CircleCheck, LoaderCircle } from 'lucide-react'
import { getWorkflowAlerts } from '../lib/supervisor'
import { SectionHeading } from './ui'

export const WorkflowSupervisor = ({ orders, onOpenOrder }) => {
  const [result, setResult] = useState({ alerts: [], source: 'checking' })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    getWorkflowAlerts(orders).then((next) => {
      if (active) {
        setResult(next)
        setLoading(false)
      }
    })
    return () => { active = false }
  }, [orders])

  const alerts = result.alerts || []
  return <div className="panel p-5"><SectionHeading eyebrow="Workflow supervisor" title="Potential issues" description="Automated checks before work moves to Accounts" action={loading ? <LoaderCircle size={15} className="animate-spin text-[#9aa79f]" /> : <span className="flex items-center gap-1 text-[10px] font-bold text-[#7d8b83]"><Bot size={13} /> {result.source}</span>} />{loading ? <div className="flex items-center gap-2 rounded-xl bg-[#f6f9f6] px-3 py-3 text-[11px] text-[#7d8b83]"><LoaderCircle size={14} className="animate-spin text-[#5f9676]" /> Reviewing completed service records...</div> : alerts.length === 0 ? <div className="flex items-center gap-2 rounded-xl border border-[#d9eadc] bg-[#f2faf3] px-3 py-3 text-[11px] font-bold text-[#4d7c5d]"><CircleCheck size={15} /> No workflow issues detected.</div> : <div className="space-y-2">{alerts.slice(0, 5).map((alert) => <button key={alert.id} onClick={() => onOpenOrder(alert.orderId)} className="group flex w-full items-start gap-3 rounded-xl border border-[#ece8df] bg-[#fffdf8] p-3 text-left transition hover:border-[#e4c78b] hover:bg-[#fffaf0]"><span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${alert.severity === 'high' ? 'bg-[#ffe5df] text-[#ad563d]' : alert.severity === 'medium' ? 'bg-[#fff0d2] text-[#a16e24]' : 'bg-[#e8f1fb] text-[#3c6e91]'}`}><AlertTriangle size={14} /></span><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><span className="font-mono text-[10px] font-bold text-[#8d9a92]">{alert.orderId}</span><span className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#a16e24]">{alert.severity}</span></span><span className="mt-1 block text-[12px] font-bold text-[#4d594f]">{alert.title}</span><span className="mt-1 block text-[11px] leading-4 text-[#7f8b82]">{alert.detail}</span></span><ChevronRight size={15} className="mt-1 shrink-0 text-[#b4bdb6] transition group-hover:translate-x-0.5" /></button>)}</div>}{alerts.length > 5 && <p className="mt-3 text-[10px] font-bold text-[#89968e]">+ {alerts.length - 5} more issues in the review queue</p>}</div>
}
