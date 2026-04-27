import { createServerSupabaseClient } from '@/lib/supabase/client'
import { formatCurrency } from '@/lib/utils'
import type { Project } from '@/types'

export default async function JobCostingPage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
  const orgId = member?.org_id
  const params = await searchParams

  const { data: projects } = await supabase.from('projects').select('*, client:clients(company)').eq('org_id', orgId)
  const { data: invoices } = await supabase.from('invoices').select('subtotal,project_id').eq('org_id', orgId)
  const { data: expenses } = await supabase.from('expenses').select('amount,project_id').eq('org_id', orgId)
  const { data: timesheets } = await supabase.from('timesheets').select('total_cost,project_id').eq('org_id', orgId)

  function getProjectMetrics(pid: string) {
    const revenue = (invoices||[]).filter(i=>i.project_id===pid).reduce((s,i)=>s+i.subtotal,0)
    const direct = (expenses||[]).filter(e=>e.project_id===pid).reduce((s,e)=>s+e.amount,0)
    const labour = (timesheets||[]).filter(t=>t.project_id===pid).reduce((s,t)=>s+t.total_cost,0)
    const totalCost = direct + labour
    const gp = revenue - totalCost
    const margin = revenue > 0 ? gp/revenue*100 : 0
    return { revenue, direct, labour, totalCost, gp, margin }
  }

  const selectedId = params.project || 'all'
  const displayProjects = selectedId === 'all' ? (projects||[]) : (projects||[]).filter(p=>p.id===selectedId)
  const rolled = displayProjects.map(p => ({ ...p, ...getProjectMetrics(p.id) }))

  const totRev = rolled.reduce((s,p)=>s+p.revenue,0)
  const totCost = rolled.reduce((s,p)=>s+p.totalCost,0)
  const totGP = totRev - totCost
  const totMargin = totRev>0 ? totGP/totRev*100 : 0

  function marginColor(m: number) {
    if (m >= 20) return 'text-emerald-600'
    if (m >= 10) return 'text-yellow-600'
    return 'text-red-600'
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{fontFamily:'var(--font-serif)'}}>Job Costing</h1>
          <p className="text-sm text-slate-500 font-mono mt-0.5">Revenue vs costs vs margin per project</p>
        </div>
        <form>
          <select name="project" defaultValue={selectedId}
            onChange={e => { const url = new URL(window.location.href); url.searchParams.set('project', e.target.value); window.location.href = url.toString() }}
            className="border border-slate-200 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-[#1e5f99] bg-white">
            <option value="all">All Projects (Rolled Up)</option>
            {(projects||[]).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </form>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-6 gap-4">
        {[
          { label:'Contract Value', value:formatCurrency((displayProjects as Project[]).reduce((s,p)=>s+(p.contract_value||0),0),0), color:'border-slate-400' },
          { label:'Invoiced', value:formatCurrency(totRev,0), color:'border-[#1e5f99]' },
          { label:'Direct Costs', value:formatCurrency(rolled.reduce((s,p)=>s+p.direct,0),0), color:'border-red-500' },
          { label:'Labour Cost', value:formatCurrency(rolled.reduce((s,p)=>s+p.labour,0),0), color:'border-orange-400' },
          { label:'Gross Profit', value:(totGP<0?'-':'')+formatCurrency(Math.abs(totGP),0), color:totGP>=0?'border-emerald-500':'border-red-500' },
          { label:'Margin %', value:totMargin.toFixed(1)+'%', color:totMargin>=20?'border-emerald-500':totMargin>=10?'border-yellow-400':'border-red-500' },
        ].map(k=>(
          <div key={k.label} className={`bg-white rounded-xl border border-slate-200 border-t-4 ${k.color} p-4`}>
            <div className="text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1">{k.label}</div>
            <div className="text-xl font-bold" style={{fontFamily:'var(--font-serif)'}}>{k.value}</div>
          </div>
        ))}
      </div>

      {/* Detailed ledger */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="bg-[#0d1b2a] px-5 py-3">
          <h2 className="text-white font-bold">Cost Ledger by Project</h2>
        </div>
        <table className="w-full">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {['Project','Client','Status','Contract','Invoiced','Direct Exp','Labour','Total Cost','Gross Profit','Margin %'].map(h=>(
                <th key={h} className="px-4 py-2.5 text-left text-[10px] font-mono uppercase tracking-widest text-slate-500">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!rolled.length ? (
              <tr><td colSpan={10} className="px-4 py-12 text-center text-slate-400 font-mono text-sm">No projects found</td></tr>
            ) : rolled.map(p => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-bold text-sm max-w-[160px] truncate">{p.name}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{(p as Project & {client?:{company:string}}).client?.company||'—'}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${p.status==='Complete'?'bg-green-100 text-green-700':p.status==='At Risk'?'bg-orange-100 text-orange-700':'bg-blue-100 text-blue-700'}`}>{p.status}</span>
                </td>
                <td className="px-4 py-3 text-sm font-mono">{p.contract_value?formatCurrency(p.contract_value,0):'—'}</td>
                <td className="px-4 py-3 text-sm font-mono font-bold text-[#1e5f99]">{p.revenue?formatCurrency(p.revenue,0):'—'}</td>
                <td className="px-4 py-3 text-sm font-mono text-red-500">{p.direct?formatCurrency(p.direct,0):'—'}</td>
                <td className="px-4 py-3 text-sm font-mono text-orange-500">{p.labour?formatCurrency(p.labour,0):'—'}</td>
                <td className="px-4 py-3 text-sm font-mono text-red-600 font-bold">{p.totalCost?formatCurrency(p.totalCost,0):'—'}</td>
                <td className={`px-4 py-3 text-sm font-bold ${p.gp>=0?'text-emerald-600':'text-red-600'}`} style={{fontFamily:'var(--font-serif)'}}>
                  {p.revenue>0?(p.gp<0?'-':'')+formatCurrency(Math.abs(p.gp),0):'—'}
                </td>
                <td className={`px-4 py-3 text-sm font-mono font-bold ${marginColor(p.margin)}`}>
                  {p.revenue>0?p.margin.toFixed(1)+'%':'—'}
                </td>
              </tr>
            ))}
          </tbody>
          {rolled.length > 1 && (
            <tfoot className="bg-[#0d1b2a]">
              <tr>
                <td colSpan={4} className="px-4 py-3 text-white font-bold text-sm">TOTAL</td>
                <td className="px-4 py-3 text-right font-mono text-sm text-white font-bold">{formatCurrency(totRev,0)}</td>
                <td className="px-4 py-3 text-right font-mono text-sm text-red-300">{formatCurrency(rolled.reduce((s,p)=>s+p.direct,0),0)}</td>
                <td className="px-4 py-3 text-right font-mono text-sm text-orange-300">{formatCurrency(rolled.reduce((s,p)=>s+p.labour,0),0)}</td>
                <td className="px-4 py-3 text-right font-mono text-sm text-red-300 font-bold">{formatCurrency(totCost,0)}</td>
                <td className={`px-4 py-3 text-right font-bold text-lg ${totGP>=0?'text-emerald-400':'text-red-400'}`} style={{fontFamily:'var(--font-serif)'}}>
                  {(totGP<0?'-':'')+formatCurrency(Math.abs(totGP),0)}
                </td>
                <td className={`px-4 py-3 text-right font-mono font-bold text-lg ${totMargin>=20?'text-emerald-400':totMargin>=10?'text-yellow-400':'text-red-400'}`}>
                  {totMargin.toFixed(1)}%
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Margin guide */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h3 className="font-bold text-slate-700 mb-3 text-sm">Margin Health Guide</h3>
        <div className="flex gap-6">
          {[
            { label: '≥ 20% Gross Margin', desc: 'Healthy — on track', color: 'text-emerald-600', dot: 'bg-emerald-500' },
            { label: '10–19% Gross Margin', desc: 'Acceptable — watch costs', color: 'text-yellow-600', dot: 'bg-yellow-400' },
            { label: '< 10% Gross Margin', desc: 'At risk — review pricing', color: 'text-red-600', dot: 'bg-red-500' },
          ].map(g => (
            <div key={g.label} className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${g.dot}`}></div>
              <div>
                <div className={`text-xs font-bold font-mono ${g.color}`}>{g.label}</div>
                <div className="text-xs text-slate-400">{g.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
