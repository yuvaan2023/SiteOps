import { createServerSupabaseClient } from '@/lib/supabase/client'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate } from '@/lib/utils'
import Link from 'next/link'
import type { Quote } from '@/types'

export default async function VariationsPage() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()

  const { data: variations } = await supabase
    .from('quotes')
    .select('*, client:clients(company)')
    .eq('org_id', member?.org_id)
    .eq('type', 'Variation')
    .order('created_at', { ascending: false })

  const totalValue = (variations || []).reduce((s, v) => s + v.subtotal, 0)
  const approved = (variations || []).filter(v => v.status === 'Approved').reduce((s, v) => s + v.subtotal, 0)
  const pending = (variations || []).filter(v => ['Draft', 'Sent', 'On Hold'].includes(v.status)).reduce((s, v) => s + v.subtotal, 0)

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-serif)' }}>Variations</h1>
          <p className="text-sm text-slate-500 font-mono mt-0.5">{variations?.length || 0} variation orders</p>
        </div>
        <Link href="/dashboard/quotes/new?type=Variation"
          className="bg-[#e07b2e] hover:bg-[#f5a053] text-white px-4 py-2 rounded-lg text-sm font-bold">
          + New Variation
        </Link>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Variations', value: formatCurrency(totalValue, 0), color: 'border-[#1e5f99]' },
          { label: 'Approved', value: formatCurrency(approved, 0), color: 'border-emerald-500' },
          { label: 'Pending Approval', value: formatCurrency(pending, 0), color: 'border-[#e07b2e]' },
        ].map(k => (
          <div key={k.label} className={`bg-white rounded-xl border border-slate-200 border-t-4 ${k.color} p-4`}>
            <div className="text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1">{k.label}</div>
            <div className="text-2xl font-bold" style={{ fontFamily: 'var(--font-serif)' }}>{k.value}</div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="w-full">
          <thead className="bg-[#0d1b2a] text-white">
            <tr>
              {['Var #', 'Client', 'Description', 'Date', 'Value (ex GST)', 'Status', 'Actions'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-widest font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!variations?.length ? (
              <tr><td colSpan={7} className="px-4 py-16 text-center text-slate-400 font-mono text-sm">
                No variations yet. <Link href="/dashboard/quotes/new?type=Variation" className="text-[#e07b2e] hover:underline">Create first →</Link>
              </td></tr>
            ) : variations.map((v: Quote & { client?: { company: string } }) => (
              <tr key={v.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3 font-mono font-bold text-sm text-[#e07b2e]">{v.number}</td>
                <td className="px-4 py-3 text-sm font-bold">{v.client?.company || '—'}</td>
                <td className="px-4 py-3 text-sm text-slate-600 max-w-[220px] truncate">{v.subject}</td>
                <td className="px-4 py-3 text-xs font-mono text-slate-500">{formatDate(v.date)}</td>
                <td className="px-4 py-3 text-sm font-mono font-bold">{formatCurrency(v.subtotal, 0)}</td>
                <td className="px-4 py-3"><Badge label={v.status} /></td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <Link href={`/dashboard/quotes/${v.id}`}
                      className="text-xs bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg font-bold">View</Link>
                    <Link href={`/dashboard/invoices/new?quoteId=${v.id}`}
                      className="text-xs bg-[#e8f0fb] text-[#1e5f99] hover:bg-[#1e5f99] hover:text-white px-3 py-1.5 rounded-lg font-bold">Invoice</Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
