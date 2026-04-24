import { createServerSupabaseClient } from '@/lib/supabase/client'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate } from '@/lib/utils'
import Link from 'next/link'
import type { Quote } from '@/types'

export default async function QuotesPage({ searchParams }: { searchParams: Promise<{ filter?: string; q?: string }> }) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
  const params = await searchParams
  const orgId = member?.org_id

  let query = supabase.from('quotes')
    .select('*, client:clients(company), items:quote_items(quantity,unit_rate)')
    .eq('org_id', orgId)
    .eq('type', 'Quote')
    .order('created_at', { ascending: false })

  if (params.filter && params.filter !== 'all') query = query.eq('status', params.filter)
  if (params.q) query = query.ilike('subject', `%${params.q}%`)
  const { data: quotes } = await query

  const stats = {
    total: quotes?.length || 0,
    open: quotes?.filter(q => ['Draft', 'Sent'].includes(q.status)).length || 0,
    approved: quotes?.filter(q => q.status === 'Approved').length || 0,
    pipeline: quotes?.filter(q => ['Draft', 'Sent'].includes(q.status)).reduce((s, q) => s + q.subtotal, 0) || 0,
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-serif)' }}>Quotes</h1>
          <p className="text-sm text-slate-500 font-mono mt-0.5">{stats.total} total · {stats.open} open · {formatCurrency(stats.pipeline, 0)} pipeline</p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/quotes/new?ai=1"
            className="bg-[#0d1b2a] hover:bg-[#1a2e45] text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors flex items-center gap-2">
            🤖 AI Generate
          </Link>
          <Link href="/dashboard/quotes/new"
            className="bg-[#e07b2e] hover:bg-[#f5a053] text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors">
            + New Quote
          </Link>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
          {['all', 'Draft', 'Sent', 'Approved', 'Rejected', 'On Hold'].map(f => (
            <Link key={f} href={`/dashboard/quotes?filter=${f}${params.q ? `&q=${params.q}` : ''}`}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                (params.filter === f || (!params.filter && f === 'all'))
                  ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}>
              {f === 'all' ? 'All' : f}
            </Link>
          ))}
        </div>
        <form className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 shadow-sm">
          <span className="text-slate-400 text-sm">🔍</span>
          <input name="q" defaultValue={params.q} placeholder="Search quotes..."
            className="text-sm outline-none w-44" />
          {params.filter && <input type="hidden" name="filter" value={params.filter} />}
        </form>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="w-full">
          <thead className="bg-[#0d1b2a] text-white">
            <tr>
              {['Quote #', 'Client', 'Subject', 'Date', 'Valid Until', 'Value (ex GST)', 'Status', 'Actions'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-widest font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!quotes?.length ? (
              <tr><td colSpan={8} className="px-4 py-16 text-center text-slate-400 font-mono text-sm">
                No quotes yet. <Link href="/dashboard/quotes/new" className="text-[#1e5f99] hover:underline">Create your first quote →</Link>
              </td></tr>
            ) : quotes.map((q: Quote & { client?: { company: string } }) => (
              <tr key={q.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3 font-mono font-bold text-sm text-[#1e5f99]">{q.number}</td>
                <td className="px-4 py-3 text-sm font-bold">{q.client?.company || '—'}</td>
                <td className="px-4 py-3 text-sm text-slate-600 max-w-[200px] truncate">{q.subject}</td>
                <td className="px-4 py-3 text-xs font-mono text-slate-500">{formatDate(q.date)}</td>
                <td className="px-4 py-3 text-xs font-mono text-slate-500">{formatDate(q.valid_until)}</td>
                <td className="px-4 py-3 text-sm font-mono font-bold">{formatCurrency(q.subtotal, 0)}</td>
                <td className="px-4 py-3"><Badge label={q.status} /></td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <Link href={`/dashboard/quotes/${q.id}`}
                      className="text-xs bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg font-bold transition-colors">View</Link>
                    <Link href={`/dashboard/invoices/new?quoteId=${q.id}`}
                      className="text-xs bg-[#e8f0fb] text-[#1e5f99] hover:bg-[#1e5f99] hover:text-white px-3 py-1.5 rounded-lg font-bold transition-colors">Invoice</Link>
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
