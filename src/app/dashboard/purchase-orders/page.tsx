import { createServerSupabaseClient } from '@/lib/supabase/client'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate } from '@/lib/utils'
import Link from 'next/link'
export default async function PurchaseOrdersPage() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
  const { data: pos } = await supabase.from('purchase_orders').select('*, supplier:clients(company), project:projects(name)').eq('org_id', member?.org_id).order('created_at', { ascending: false })
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold" style={{fontFamily:'var(--font-serif)'}}>Purchase Orders</h1>
        <Link href="/dashboard/purchase-orders/new" className="bg-[#1e5f99] text-white px-4 py-2 rounded-lg text-sm font-bold">+ New PO</Link>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="w-full">
          <thead className="bg-[#0d1b2a] text-white">
            <tr>{['PO #','Supplier','Project','Description','Order Date','Expected','Value','Status'].map(h=><th key={h} className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-widest font-medium">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!pos?.length ? <tr><td colSpan={8} className="px-4 py-16 text-center text-slate-400 font-mono text-sm">No POs yet. <Link href="/dashboard/purchase-orders/new" className="text-[#1e5f99]">Create first →</Link></td></tr>
            : pos.map((p:any) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono font-bold text-sm text-[#1e5f99]">{p.number}</td>
                <td className="px-4 py-3 text-sm font-bold">{p.supplier?.company||'—'}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{p.project?.name||'—'}</td>
                <td className="px-4 py-3 text-sm max-w-[160px] truncate">{p.description}</td>
                <td className="px-4 py-3 text-xs font-mono text-slate-500">{formatDate(p.order_date)}</td>
                <td className="px-4 py-3 text-xs font-mono text-slate-500">{formatDate(p.expected_delivery)}</td>
                <td className="px-4 py-3 text-sm font-mono font-bold">{formatCurrency(p.subtotal,0)}</td>
                <td className="px-4 py-3"><Badge label={p.status}/></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
