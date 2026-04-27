import { createServerSupabaseClient } from '@/lib/supabase/server'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/lib/utils'
import Link from 'next/link'
import type { Client } from '@/types'

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string; type?: string }> }) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
  const params = await searchParams
  const orgId = member?.org_id

  let query = supabase.from('clients').select('*').eq('org_id', orgId).order('created_at', { ascending: false })
  if (params.q) query = query.ilike('company', `%${params.q}%`)
  if (params.type && params.type !== 'all') query = query.eq('type', params.type)
  const { data: clients } = await query

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-serif)' }}>Clients</h1>
          <p className="text-sm text-slate-500 font-mono mt-0.5">{clients?.length || 0} records</p>
        </div>
        <Link href="/dashboard/clients/new"
          className="bg-[#1e5f99] hover:bg-[#2878c4] text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors">
          + Add Client
        </Link>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <form className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 shadow-sm">
          <span className="text-slate-400">🔍</span>
          <input name="q" defaultValue={params.q} placeholder="Search clients..." className="text-sm outline-none w-48" />
          {params.type && <input type="hidden" name="type" value={params.type} />}
        </form>
        <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
          {['all', 'Client', 'Subcontractor', 'Supplier', 'Consultant'].map(t => (
            <Link key={t} href={`/dashboard/clients?${params.q ? `q=${params.q}&` : ''}type=${t}`}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                (params.type === t || (!params.type && t === 'all'))
                  ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}>
              {t === 'all' ? 'All' : t}
            </Link>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="w-full">
          <thead className="bg-[#0d1b2a] text-white">
            <tr>
              {['Company', 'Contact', 'Type', 'Status', 'Phone', 'Email', 'Total Value', 'Actions'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-widest font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!clients?.length ? (
              <tr><td colSpan={8} className="px-4 py-16 text-center text-slate-400 font-mono text-sm">No clients yet. <Link href="/dashboard/clients/new" className="text-[#1e5f99] hover:underline">Add your first client →</Link></td></tr>
            ) : clients.map((c: Client) => (
              <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3">
                  <div className="font-bold text-sm">{c.company}</div>
                  {c.abn && <div className="text-xs text-slate-400 font-mono">ABN: {c.abn}</div>}
                </td>
                <td className="px-4 py-3">
                  <div className="text-sm">{c.contact_name || '—'}</div>
                  <div className="text-xs text-slate-400">{c.role || ''}</div>
                </td>
                <td className="px-4 py-3"><Badge label={c.type} /></td>
                <td className="px-4 py-3"><Badge label={c.status} /></td>
                <td className="px-4 py-3 text-sm font-mono text-slate-600">{c.phone || '—'}</td>
                <td className="px-4 py-3 text-xs font-mono text-slate-600 truncate max-w-[160px]">{c.email || '—'}</td>
                <td className="px-4 py-3 text-sm font-mono font-bold">{c.total_value > 0 ? formatCurrency(c.total_value, 0) : '—'}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <Link href={`/dashboard/clients/${c.id}`} className="text-xs bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg font-bold transition-colors">Edit</Link>
                    <Link href={`/dashboard/quotes/new?clientId=${c.id}`} className="text-xs bg-[#fef3e8] hover:bg-[#e07b2e] hover:text-white text-[#e07b2e] px-3 py-1.5 rounded-lg font-bold transition-colors">Quote</Link>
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
