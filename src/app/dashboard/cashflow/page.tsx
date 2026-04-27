import { createServerSupabaseClient } from '@/lib/supabase/server'
import { formatCurrency, getCurrentFY, getFYMonths } from '@/lib/utils'

export default async function CashflowPage() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
  const orgId = member?.org_id
  const fy = getCurrentFY()
  const months = getFYMonths()
  const monthLabels = ['Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb','Mar','Apr','May','Jun']

  const [{ data: org }, { data: paidInvoices }, { data: expenses }] = await Promise.all([
    supabase.from('organisations').select('opening_balance').eq('id', orgId).single(),
    supabase.from('invoices').select('total,issue_date').eq('org_id', orgId).eq('status','Paid').gte('issue_date', fy.start),
    supabase.from('expenses').select('amount,gst_amount,date').eq('org_id', orgId).gte('date', fy.start),
  ])

  const OPENING = org?.opening_balance || 0

  const monthData = months.map((m, i) => {
    const inflow = (paidInvoices||[]).filter(inv => inv.issue_date?.startsWith(m)).reduce((s,inv)=>s+inv.total,0)
    const outflow = (expenses||[]).filter(e=>e.date?.startsWith(m)).reduce((s,e)=>s+e.amount+(e.gst_amount||0),0)
    return { month: monthLabels[i], inflow, outflow, net: inflow - outflow }
  })

  let running = OPENING
  const balances = monthData.map(m => { running += m.net; return running })

  const totalIn = monthData.reduce((s,m)=>s+m.inflow,0)
  const totalOut = monthData.reduce((s,m)=>s+m.outflow,0)
  const netCF = totalIn - totalOut
  const closing = OPENING + netCF

  const recentInflows = (paidInvoices||[])
    .sort((a,b)=>(b.issue_date||'').localeCompare(a.issue_date||''))
    .slice(0,8)
  const recentOutflows = (expenses||[])
    .sort((a,b)=>(b.date||'').localeCompare(a.date||''))
    .slice(0,8)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold" style={{fontFamily:'var(--font-serif)'}}>Cash Flow</h1>
        <p className="text-sm text-slate-500 font-mono mt-0.5">{fy.label} · Based on paid invoices and logged expenses</p>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-5 gap-4">
        {[
          { label:'Opening Balance', value:formatCurrency(OPENING,0), color:'border-slate-400' },
          { label:'Total Inflows', value:formatCurrency(totalIn,0), color:'border-emerald-500' },
          { label:'Total Outflows', value:formatCurrency(totalOut,0), color:'border-red-500' },
          { label:'Net Cash Flow', value:(netCF<0?'-':'')+formatCurrency(Math.abs(netCF),0), color:netCF>=0?'border-emerald-500':'border-red-500' },
          { label:'Closing Balance', value:formatCurrency(closing,0), color:closing>=0?'border-[#1e5f99]':'border-red-500' },
        ].map(k=>(
          <div key={k.label} className={`bg-white rounded-xl border border-slate-200 border-t-4 ${k.color} p-4`}>
            <div className="text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1">{k.label}</div>
            <div className="text-xl font-bold" style={{fontFamily:'var(--font-serif)'}}>{k.value}</div>
          </div>
        ))}
      </div>

      {/* Monthly table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="bg-[#0d1b2a] px-5 py-3 flex items-center justify-between">
          <h2 className="text-white font-bold">Monthly Cash Flow</h2>
          <span className="text-slate-400 text-xs font-mono">Opening balance: {formatCurrency(OPENING,0)}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 text-left text-[10px] font-mono uppercase tracking-widest text-slate-500 w-32">Month</th>
                <th className="px-4 py-2.5 text-right text-[10px] font-mono uppercase tracking-widest text-slate-500">Inflows</th>
                <th className="px-4 py-2.5 text-right text-[10px] font-mono uppercase tracking-widest text-slate-500">Outflows</th>
                <th className="px-4 py-2.5 text-right text-[10px] font-mono uppercase tracking-widest text-slate-500">Net</th>
                <th className="px-4 py-2.5 text-right text-[10px] font-mono uppercase tracking-widest text-slate-500">Running Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthData.map((m, i) => (
                <tr key={m.month} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-bold text-sm">{m.month}</td>
                  <td className="px-4 py-3 text-right font-mono text-sm text-emerald-600 font-bold">
                    {m.inflow > 0 ? '+'+formatCurrency(m.inflow,0) : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-sm text-red-500">
                    {m.outflow > 0 ? '-'+formatCurrency(m.outflow,0) : '—'}
                  </td>
                  <td className={`px-4 py-3 text-right font-mono text-sm font-bold ${m.net>=0?'text-emerald-600':'text-red-500'}`}>
                    {m.net!==0 ? (m.net>0?'+':'')+formatCurrency(m.net,0) : '—'}
                  </td>
                  <td className={`px-4 py-3 text-right font-mono text-sm font-bold ${balances[i]>=0?'text-slate-900':'text-red-600'}`}>
                    {formatCurrency(balances[i],0)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-[#0d1b2a]">
              <tr>
                <td className="px-4 py-3 text-white font-bold text-sm">TOTAL</td>
                <td className="px-4 py-3 text-right font-mono text-sm text-emerald-400 font-bold">+{formatCurrency(totalIn,0)}</td>
                <td className="px-4 py-3 text-right font-mono text-sm text-red-400 font-bold">-{formatCurrency(totalOut,0)}</td>
                <td className={`px-4 py-3 text-right font-mono text-sm font-bold ${netCF>=0?'text-emerald-400':'text-red-400'}`}>
                  {netCF>=0?'+':''}{formatCurrency(netCF,0)}
                </td>
                <td className="px-4 py-3 text-right font-mono text-lg font-bold text-white">
                  {formatCurrency(closing,0)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Inflows / Outflows timelines */}
      <div className="grid grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
          <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
            Recent Inflows (Paid Invoices)
          </h3>
          <div className="space-y-3">
            {!recentInflows.length ? (
              <p className="text-slate-400 text-sm font-mono text-center py-4">No paid invoices yet</p>
            ) : recentInflows.map((inv: { issue_date?: string; total: number }, i) => (
              <div key={i} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0"></div>
                  <div className="text-xs font-mono text-slate-500">{inv.issue_date || '—'}</div>
                </div>
                <div className="text-sm font-mono font-bold text-emerald-600">+{formatCurrency(inv.total,2)}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
          <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block"></span>
            Recent Outflows (Expenses)
          </h3>
          <div className="space-y-3">
            {!recentOutflows.length ? (
              <p className="text-slate-400 text-sm font-mono text-center py-4">No expenses logged yet</p>
            ) : recentOutflows.map((exp: { date?: string; amount: number; gst_amount?: number }, i) => (
              <div key={i} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0"></div>
                  <div className="text-xs font-mono text-slate-500">{exp.date || '—'}</div>
                </div>
                <div className="text-sm font-mono font-bold text-red-500">-{formatCurrency(exp.amount+(exp.gst_amount||0),2)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
