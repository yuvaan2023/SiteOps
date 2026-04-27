import { createServerSupabaseClient } from '@/lib/supabase/server'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate } from '@/lib/utils'
import Link from 'next/link'
import type { Invoice } from '@/types'

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
  const params = await searchParams
  const orgId = member?.org_id
  const today = new Date().toISOString().split('T')[0]

  let query = supabase.from('invoices').select('*, client:clients(company)').eq('org_id', orgId).order('created_at', { ascending: false })
  if (params.filter && params.filter !== 'all') query = query.eq('status', params.filter)
  const { data: invoices } = await query

  const totalInvoiced = (invoices || []).reduce((s, i) => s + i.total, 0)
  const totalPaid = (invoices || []).filter(i => i.status === 'Paid').reduce((s, i) => s + i.total, 0)
  const totalOutstanding = (invoices || []).filter(i => ['Sent', 'Draft'].includes(i.status)).reduce((s, i) => s + i.total, 0)
  const totalOverdue = (invoices || []).filter(i => i.status === 'Overdue' || (i.status === 'Sent' && i.due_date && i.due_date < today)).reduce((s, i) => s + i.total, 0)

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-serif)' }}>Invoices</h1>
          <p className="text-sm text-slate-500 font-mono mt-0.5">{invoices?.length || 0} invoices</p>
        </div>
        <Link href="/dashboard/invoices/new" className="bg-[#1e5f99] hover:bg-[#2878c4] text-white px-4 py-2 rounded-lg text-sm font-bold">
          + New Invoice
        </Link>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Total Invoiced', value: formatCurrency(totalInvoiced, 0), color: 'border-[#1e5f99]' },
          { label: 'Collected', value: formatCurrency(totalPaid, 0), color: 'border-emerald-500' },
          { label: 'Outstanding', value: formatCurrency(totalOutstanding, 0), color: 'border-[#e07b2e]' },
          { label: 'Overdue', value: formatCurrency(totalOverdue, 0), color: 'border-red-500' },
        ].map(k => (
          <div key={k.label} className={`bg-white rounded-xl border border-slate-200 border-t-4 ${k.color} p-4`}>
            <div className="text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1">{k.label}</div>
            <div className="text-2xl font-bold" style={{ fontFamily: 'var(--font-serif)' }}>{k.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-lg w-fit">
        {['all', 'Draft', 'Sent', 'Paid', 'Overdue', 'Disputed'].map(f => (
          <Link key={f} href={`/dashboard/invoices?filter=${f}`}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
              (params.filter === f || (!params.filter && f === 'all'))
                ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}>
            {f === 'all' ? 'All' : f}
          </Link>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="w-full">
          <thead className="bg-[#0d1b2a] text-white">
            <tr>
              {['Invoice #', 'Client', 'Description', 'Issue Date', 'Due Date', 'Amount (inc GST)', 'Status', 'Days', 'Actions'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-widest font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!invoices?.length ? (
              <tr><td colSpan={9} className="px-4 py-16 text-center text-slate-400 font-mono text-sm">
                No invoices yet. <Link href="/dashboard/invoices/new" className="text-[#1e5f99] hover:underline">Create your first invoice →</Link>
              </td></tr>
            ) : invoices.map((inv: Invoice & { client?: { company: string } }) => {
              const days = inv.due_date ? Math.round((Date.now() - new Date(inv.due_date).getTime()) / 86400000) : 0
              const isOverdue = (inv.status === 'Sent' && inv.due_date && inv.due_date < today) || inv.status === 'Overdue'
              return (
                <tr key={inv.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 font-mono font-bold text-sm text-[#1e5f99]">{inv.number}</td>
                  <td className="px-4 py-3 text-sm font-bold">{inv.client?.company || '—'}</td>
                  <td className="px-4 py-3 text-sm text-slate-600 max-w-[180px] truncate">{inv.description}</td>
                  <td className="px-4 py-3 text-xs font-mono text-slate-500">{formatDate(inv.issue_date)}</td>
                  <td className="px-4 py-3 text-xs font-mono text-slate-500">{formatDate(inv.due_date)}</td>
                  <td className="px-4 py-3 text-sm font-mono font-bold">{formatCurrency(inv.total, 2)}</td>
                  <td className="px-4 py-3"><Badge label={inv.status} /></td>
                  <td className="px-4 py-3 text-xs font-mono">
                    {inv.status === 'Paid' ? '—' : isOverdue
                      ? <span className="text-red-600 font-bold">+{days}d</span>
                      : days < 0 ? <span className="text-slate-500">{Math.abs(days)}d left</span> : 'Due'}
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/dashboard/invoices/${inv.id}`}
                      className="text-xs bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg font-bold transition-colors">View</Link>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
