import { createServerSupabaseClient } from '@/lib/supabase/client'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate } from '@/lib/utils'
import Link from 'next/link'

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
  const params = await searchParams
  let query = supabase.from('expenses').select('*, project:projects(name), supplier:clients(company)').eq('org_id', member?.org_id).order('date', { ascending: false })
  if (params.cat && params.cat !== 'all') query = query.eq('category', params.cat)
  const { data: expenses } = await query
  const total = (expenses||[]).reduce((s,e) => s+e.amount, 0)
  const cats = ['Labour','Materials','Plant & Equipment','Subcontractor','Overhead','Vehicle','Insurance','Software & Tools','Other']
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{fontFamily:'var(--font-serif)'}}>Expenses</h1>
          <p className="text-sm text-slate-500 font-mono mt-0.5">{expenses?.length||0} records · {formatCurrency(total,0)} total</p>
        </div>
        <Link href="/dashboard/expenses/new" className="bg-[#1e5f99] hover:bg-[#2878c4] text-white px-4 py-2 rounded-lg text-sm font-bold">+ Add Expense</Link>
      </div>
      <div className="flex gap-1 bg-slate-100 p-1 rounded-lg flex-wrap">
        {['all',...cats].map(c => (
          <Link key={c} href={`/dashboard/expenses?cat=${c}`}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${(params.cat===c||(!params.cat&&c==='all'))?'bg-white text-slate-900 shadow-sm':'text-slate-500 hover:text-slate-800'}`}>
            {c==='all'?'All':c}
          </Link>
        ))}
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="w-full">
          <thead className="bg-[#0d1b2a] text-white">
            <tr>{['Date','Description','Category','Project','Supplier','Amount','GST','Actions'].map(h=>(
              <th key={h} className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-widest font-medium">{h}</th>
            ))}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!expenses?.length ? (
              <tr><td colSpan={8} className="px-4 py-16 text-center text-slate-400 font-mono text-sm">No expenses yet. <Link href="/dashboard/expenses/new" className="text-[#1e5f99] hover:underline">Add your first →</Link></td></tr>
            ) : expenses.map((e: any) => (
              <tr key={e.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 text-xs font-mono text-slate-500">{formatDate(e.date)}</td>
                <td className="px-4 py-3 text-sm font-bold max-w-[180px] truncate">{e.description}</td>
                <td className="px-4 py-3"><Badge label={e.category} /></td>
                <td className="px-4 py-3 text-xs text-slate-500">{e.project?.name||'—'}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{e.supplier?.company||'—'}</td>
                <td className="px-4 py-3 text-sm font-mono font-bold">{formatCurrency(e.amount,2)}</td>
                <td className="px-4 py-3 text-xs font-mono text-slate-400">{e.gst_amount>0?formatCurrency(e.gst_amount,2):'—'}</td>
                <td className="px-4 py-3"><span className="text-xs text-red-500 hover:text-red-700 cursor-pointer font-bold">✕</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
