import { createServerSupabaseClient } from '@/lib/supabase/server'
import { formatCurrency, formatDate } from '@/lib/utils'
import Link from 'next/link'
export default async function TimesheetsPage() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
  const { data: ts } = await supabase.from('timesheets').select('*, project:projects(name)').eq('org_id', member?.org_id).order('date', { ascending: false })
  const totalHrs = (ts||[]).reduce((s,t) => s+t.standard_hours+t.overtime_hours, 0)
  const totalCost = (ts||[]).reduce((s,t) => s+t.total_cost, 0)
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{fontFamily:'var(--font-serif)'}}>Timesheets</h1>
          <p className="text-sm text-slate-500 font-mono">{totalHrs.toFixed(1)}h total · {formatCurrency(totalCost,0)} labour cost</p>
        </div>
        <Link href="/dashboard/timesheets/new" className="bg-[#1e5f99] text-white px-4 py-2 rounded-lg text-sm font-bold">+ Log Hours</Link>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="w-full">
          <thead className="bg-[#0d1b2a] text-white">
            <tr>{['Date','Worker','Trade','Project','Hrs','OT','Rate','Cost','Billable'].map(h=><th key={h} className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-widest font-medium">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!ts?.length ? <tr><td colSpan={9} className="px-4 py-16 text-center text-slate-400 font-mono text-sm">No timesheets. <Link href="/dashboard/timesheets/new" className="text-[#1e5f99]">Log first entry →</Link></td></tr>
            : ts.map((t:any) => (
              <tr key={t.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 text-xs font-mono">{formatDate(t.date)}</td>
                <td className="px-4 py-3 text-sm font-bold">{t.worker_name}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{t.trade||'—'}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{t.project?.name||'—'}</td>
                <td className="px-4 py-3 text-sm font-mono text-center">{t.standard_hours}</td>
                <td className="px-4 py-3 text-sm font-mono text-center text-orange-500">{t.overtime_hours||'—'}</td>
                <td className="px-4 py-3 text-xs font-mono">${t.hourly_rate}/hr</td>
                <td className="px-4 py-3 text-sm font-mono font-bold">{formatCurrency(t.total_cost,0)}</td>
                <td className="px-4 py-3"><span className={`text-xs font-bold px-2 py-0.5 rounded-full ${t.is_billable?'bg-green-100 text-green-700':'bg-slate-100 text-slate-500'}`}>{t.is_billable?'Yes':'No'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
