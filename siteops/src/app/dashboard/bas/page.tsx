import { createServerSupabaseClient } from '@/lib/supabase/client'
import { formatCurrency, getCurrentFY, getFYMonths } from '@/lib/utils'
import Link from 'next/link'

export default async function BASPage({ searchParams }: { searchParams: Promise<{ quarter?: string }> }) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
  const orgId = member?.org_id
  const params = await searchParams

  const fy = getCurrentFY()
  const fyMonths = getFYMonths()

  // Quarter ranges (Australian FY quarters)
  const quarters = [
    { label: 'Q1 (Jul–Sep)', start: fyMonths[0], end: fyMonths[2] },
    { label: 'Q2 (Oct–Dec)', start: fyMonths[3], end: fyMonths[5] },
    { label: 'Q3 (Jan–Mar)', start: fyMonths[6], end: fyMonths[8] },
    { label: 'Q4 (Apr–Jun)', start: fyMonths[9], end: fyMonths[11] },
  ]
  const currentQ = parseInt(params.quarter || '1') - 1
  const selectedQ = quarters[Math.min(currentQ, 3)]

  const dateStart = selectedQ.start + '-01'
  const dateEnd = selectedQ.end + '-31'

  // Fetch invoices in period (taxable sales)
  const { data: invoices } = await supabase.from('invoices')
    .select('subtotal, gst_amount, total, gst_rate')
    .eq('org_id', orgId)
    .gte('issue_date', dateStart)
    .lte('issue_date', dateEnd)

  // Fetch expenses in period (purchases with GST credits)
  const { data: expenses } = await supabase.from('expenses')
    .select('amount, gst_amount, gst_rate')
    .eq('org_id', orgId)
    .gte('date', dateStart)
    .lte('date', dateEnd)

  // BAS Calculations (simplified cash basis)
  const G1 = (invoices || []).reduce((s, i) => s + (i.total || 0), 0)              // Total sales inc GST
  const G2 = 0                                                                        // Export sales (not applicable for most)
  const G3 = (invoices || []).filter(i => i.gst_rate === 0).reduce((s, i) => s + (i.subtotal || 0), 0) // GST-free sales
  const G4 = 0                                                                        // Input taxed sales
  const G5 = G1 - G2 - G3 - G4
  const G6 = (invoices || []).reduce((s, i) => s + (i.gst_amount || 0), 0)         // GST on sales (1A)
  const G7 = 0                                                                        // Adjustments
  const G8 = G6 + G7                                                                  // Total GST collected

  const G10 = (expenses || []).reduce((s, e) => s + ((e.amount || 0) + (e.gst_amount || 0)), 0) // Total acquisitions
  const G11 = G10
  const G9 = (expenses || []).reduce((s, e) => s + (e.gst_amount || 0), 0)         // GST credits (1B)

  const netGST = G6 - G9  // Amount to pay (positive) or refund (negative)

  function BASRow({ code, label, value, highlight = false }: { code: string; label: string; value: number; highlight?: boolean }) {
    return (
      <tr className={highlight ? 'bg-slate-50' : ''}>
        <td className="px-5 py-3 font-mono text-sm font-bold text-[#1e5f99] w-16">{code}</td>
        <td className="px-5 py-3 text-sm text-slate-700">{label}</td>
        <td className="px-5 py-3 text-right font-mono font-bold text-sm">{formatCurrency(value, 2)}</td>
      </tr>
    )
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-serif)' }}>BAS Report</h1>
          <p className="text-sm text-slate-500 font-mono mt-0.5">Business Activity Statement — {fy.label}</p>
        </div>
        <a href={`/api/bas/export?quarter=${currentQ + 1}`}
          className="bg-slate-800 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-slate-700 transition-colors">
          ⬇ Export CSV
        </a>
      </div>

      {/* Quarter tabs */}
      <div className="flex gap-2 bg-slate-100 p-1 rounded-xl">
        {quarters.map((q, i) => (
          <Link key={q.label} href={`/dashboard/bas?quarter=${i + 1}`}
            className={`flex-1 text-center py-2 rounded-lg text-xs font-bold transition-colors ${
              i === currentQ ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}>
            {q.label}
          </Link>
        ))}
      </div>

      {/* Period summary */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 text-center">
          <div className="text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1">GST Collected (1A)</div>
          <div className="text-2xl font-bold font-mono text-slate-900">{formatCurrency(G6, 2)}</div>
          <div className="text-xs text-slate-500 mt-1 font-mono">From {(invoices || []).length} invoices</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 text-center">
          <div className="text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1">GST Credits (1B)</div>
          <div className="text-2xl font-bold font-mono text-slate-900">{formatCurrency(G9, 2)}</div>
          <div className="text-xs text-slate-500 mt-1 font-mono">From {(expenses || []).length} purchases</div>
        </div>
        <div className={`rounded-xl border p-5 text-center ${netGST >= 0 ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
          <div className="text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1">{netGST >= 0 ? 'Net GST Payable' : 'GST Refund'}</div>
          <div className={`text-2xl font-bold font-mono ${netGST >= 0 ? 'text-red-600' : 'text-green-600'}`}>{formatCurrency(Math.abs(netGST), 2)}</div>
          <div className="text-xs text-slate-500 mt-1 font-mono">{netGST >= 0 ? 'Due to ATO' : 'Refund from ATO'}</div>
        </div>
      </div>

      {/* Full BAS table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="bg-[#0d1b2a] px-5 py-4">
          <h2 className="text-white font-bold">GST Calculation Worksheet</h2>
          <p className="text-slate-400 text-xs font-mono mt-0.5">{selectedQ.label} · {dateStart} to {dateEnd}</p>
        </div>
        <table className="w-full">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-5 py-3 text-left text-[10px] font-mono uppercase tracking-widest text-slate-500 w-16">Field</th>
              <th className="px-5 py-3 text-left text-[10px] font-mono uppercase tracking-widest text-slate-500">Description</th>
              <th className="px-5 py-3 text-right text-[10px] font-mono uppercase tracking-widest text-slate-500">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr className="bg-[#e8f0fb]"><td colSpan={3} className="px-5 py-2 text-xs font-mono font-bold text-[#1e5f99] uppercase tracking-widest">PART A — GST on Sales</td></tr>
            <BASRow code="G1" label="Total sales (incl. GST if applicable)" value={G1} />
            <BASRow code="G2" label="Export sales" value={G2} />
            <BASRow code="G3" label="Other GST-free sales" value={G3} />
            <BASRow code="G4" label="Input taxed sales" value={G4} />
            <BASRow code="G5" label="Total of G2 + G3 + G4" value={G2 + G3 + G4} highlight />
            <BASRow code="G6" label="Total taxable sales (G1 minus G5)" value={G5} highlight />
            <BASRow code="1A" label="GST on sales (G6 ÷ 11)" value={G6} highlight />
            <BASRow code="G7" label="Adjustments (if applicable)" value={G7} />
            <tr className="bg-[#e8f0fb]"><td colSpan={3} className="px-5 py-2 text-xs font-mono font-bold text-[#1e5f99] uppercase tracking-widest">PART B — GST Credits on Purchases</td></tr>
            <BASRow code="G10" label="Capital acquisitions" value={0} />
            <BASRow code="G11" label="Non-capital acquisitions" value={G10} />
            <BASRow code="G13" label="Total acquisitions (G10 + G11)" value={G10} highlight />
            <BASRow code="1B" label="GST credits on purchases (G13 ÷ 11)" value={G9} highlight />
            <tr className="bg-[#0d1b2a]">
              <td className="px-5 py-4 font-mono text-sm font-bold text-[#e07b2e]">NET</td>
              <td className="px-5 py-4 text-sm font-bold text-white">{netGST >= 0 ? 'GST to pay to ATO (1A − 1B)' : 'GST refund from ATO (1B − 1A)'}</td>
              <td className={`px-5 py-4 text-right font-mono font-bold text-lg ${netGST >= 0 ? 'text-red-400' : 'text-green-400'}`}>
                {netGST >= 0 ? '' : '('}{formatCurrency(Math.abs(netGST), 2)}{netGST < 0 ? ')' : ''}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* ATO reminder */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-5">
        <div className="flex items-start gap-3">
          <span className="text-2xl">⚠️</span>
          <div>
            <p className="text-sm font-bold text-amber-900">Important — Review before lodging</p>
            <p className="text-sm text-amber-800 mt-1 leading-relaxed">
              This report is a guide based on data entered in SiteOps. Always review with your accountant or BAS agent before lodging with the ATO.
              Lodge your BAS at <a href="https://www.ato.gov.au" target="_blank" rel="noreferrer" className="underline">ato.gov.au</a> or through your tax agent.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
