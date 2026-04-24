import { createServerSupabaseClient } from '@/lib/supabase/client'
import { formatCurrency, getCurrentFY, getFYMonths } from '@/lib/utils'

export default async function PLPage() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
  const orgId = member?.org_id
  const fy = getCurrentFY()
  const months = getFYMonths()

  const [{ data: invoices }, { data: expenses }] = await Promise.all([
    supabase.from('invoices').select('subtotal,gst_amount,issue_date').eq('org_id', orgId).gte('issue_date', fy.start),
    supabase.from('expenses').select('amount,gst_amount,category,date').eq('org_id', orgId).gte('date', fy.start),
  ])

  const OVERHEAD_CATS = ['Overhead','Vehicle','Insurance','Software & Tools']

  const monthData = months.map(m => {
    const rev = (invoices||[]).filter(i => i.issue_date?.startsWith(m)).reduce((s,i) => s+i.subtotal, 0)
    const direct = (expenses||[]).filter(e => e.date?.startsWith(m) && !OVERHEAD_CATS.includes(e.category)).reduce((s,e) => s+e.amount, 0)
    const overhead = (expenses||[]).filter(e => e.date?.startsWith(m) && OVERHEAD_CATS.includes(e.category)).reduce((s,e) => s+e.amount, 0)
    const gp = rev - direct
    const np = gp - overhead
    return { month: m, rev, direct, overhead, gp, np, gpPct: rev>0?gp/rev*100:0, npPct: rev>0?np/rev*100:0 }
  })

  const totalRev = monthData.reduce((s,m) => s+m.rev, 0)
  const totalDirect = monthData.reduce((s,m) => s+m.direct, 0)
  const totalOH = monthData.reduce((s,m) => s+m.overhead, 0)
  const totalGP = totalRev - totalDirect
  const totalNP = totalGP - totalOH
  const gpMargin = totalRev>0 ? totalGP/totalRev*100 : 0
  const npMargin = totalRev>0 ? totalNP/totalRev*100 : 0

  const monthLabels = ['Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb','Mar','Apr','May','Jun']

  function PLRow({ label, values, bold, negative, highlight }: { label: string; values: number[]; bold?: boolean; negative?: boolean; highlight?: boolean }) {
    const total = values.reduce((s,v)=>s+v,0)
    return (
      <tr className={highlight ? 'bg-[#0d1b2a] text-white' : bold ? 'bg-slate-50' : ''}>
        <td className={`px-4 py-2.5 text-sm ${bold?'font-bold':''} ${highlight?'text-white':''}`}>{label}</td>
        {values.map((v,i) => (
          <td key={i} className={`px-3 py-2.5 text-right text-xs font-mono ${v<0?'text-red-500':negative&&v>0?'text-slate-600':''} ${highlight?'text-white font-bold':''}`}>
            {v!==0 ? formatCurrency(v,0) : '—'}
          </td>
        ))}
        <td className={`px-4 py-2.5 text-right text-sm font-mono font-bold ${total<0?'text-red-500':''} ${highlight?'text-white':''}`}>
          {total!==0 ? formatCurrency(total,0) : '—'}
        </td>
      </tr>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-serif)' }}>Profit &amp; Loss</h1>
          <p className="text-sm text-slate-500 font-mono mt-0.5">{fy.label} · All figures ex GST</p>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-5 gap-4">
        {[
          { label: 'Revenue', value: formatCurrency(totalRev,0), color: 'border-[#1e5f99]' },
          { label: 'Direct Costs', value: formatCurrency(totalDirect,0), color: 'border-red-500' },
          { label: 'Gross Profit', value: formatCurrency(totalGP,0), sub: `${gpMargin.toFixed(1)}% margin`, color: 'border-emerald-500' },
          { label: 'Overheads', value: formatCurrency(totalOH,0), color: 'border-orange-400' },
          { label: 'Net Profit', value: formatCurrency(totalNP,0), sub: `${npMargin.toFixed(1)}% margin`, color: totalNP>=0?'border-emerald-500':'border-red-500' },
        ].map(k => (
          <div key={k.label} className={`bg-white rounded-xl border border-slate-200 border-t-4 ${k.color} p-4`}>
            <div className="text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1">{k.label}</div>
            <div className={`text-xl font-bold ${k.label==='Net Profit'&&totalNP<0?'text-red-600':''}`} style={{ fontFamily: 'var(--font-serif)' }}>{k.value}</div>
            {k.sub && <div className="text-xs font-mono text-slate-400 mt-0.5">{k.sub}</div>}
          </div>
        ))}
      </div>

      {/* P&L Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="bg-[#0d1b2a] px-5 py-3">
          <h2 className="text-white font-bold">Monthly P&L Statement — {fy.label}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 text-left text-[10px] font-mono uppercase tracking-widest text-slate-500 w-40">Line Item</th>
                {monthLabels.map(m => <th key={m} className="px-3 py-2.5 text-right text-[10px] font-mono uppercase tracking-widest text-slate-500">{m}</th>)}
                <th className="px-4 py-2.5 text-right text-[10px] font-mono uppercase tracking-widest text-slate-500">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr className="bg-blue-50"><td colSpan={14} className="px-4 py-1.5 text-[10px] font-mono font-bold text-[#1e5f99] uppercase tracking-widest">REVENUE</td></tr>
              <PLRow label="Contract Revenue" values={monthData.map(m=>m.rev)} />
              <tr className="bg-blue-50"><td colSpan={14} className="px-4 py-1.5 text-[10px] font-mono font-bold text-red-600 uppercase tracking-widest">DIRECT COSTS</td></tr>
              <PLRow label="Materials & Plant & Labour" values={monthData.map(m=>m.direct)} negative />
              <tr className="bg-slate-100">
                <td className="px-4 py-2.5 text-sm font-bold">Gross Profit</td>
                {monthData.map((m,i) => <td key={i} className={`px-3 py-2.5 text-right text-xs font-mono font-bold ${m.gp<0?'text-red-500':'text-emerald-600'}`}>{m.gp!==0?formatCurrency(m.gp,0):'—'}</td>)}
                <td className={`px-4 py-2.5 text-right text-sm font-mono font-bold ${totalGP<0?'text-red-500':'text-emerald-600'}`}>{formatCurrency(totalGP,0)}</td>
              </tr>
              <tr className="bg-orange-50"><td colSpan={14} className="px-4 py-1.5 text-[10px] font-mono font-bold text-orange-600 uppercase tracking-widest">OVERHEADS</td></tr>
              <PLRow label="Fixed Costs & Overheads" values={monthData.map(m=>m.overhead)} negative />
              <PLRow label="NET PROFIT" values={monthData.map(m=>m.np)} bold highlight />
              <tr className="bg-slate-50">
                <td className="px-4 py-2 text-[10px] font-mono text-slate-500">GP Margin %</td>
                {monthData.map((m,i) => <td key={i} className="px-3 py-2 text-right text-[10px] font-mono text-slate-500">{m.rev>0?m.gpPct.toFixed(1)+'%':'—'}</td>)}
                <td className="px-4 py-2 text-right text-[10px] font-mono text-slate-500">{gpMargin.toFixed(1)}%</td>
              </tr>
              <tr className="bg-slate-50">
                <td className="px-4 py-2 text-[10px] font-mono text-slate-500">NP Margin %</td>
                {monthData.map((m,i) => <td key={i} className="px-3 py-2 text-right text-[10px] font-mono text-slate-500">{m.rev>0?m.npPct.toFixed(1)+'%':'—'}</td>)}
                <td className="px-4 py-2 text-right text-[10px] font-mono text-slate-500">{npMargin.toFixed(1)}%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
