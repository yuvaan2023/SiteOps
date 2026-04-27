import { createServerSupabaseClient } from '@/lib/supabase/server'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate } from '@/lib/utils'
import Link from 'next/link'
export default async function ProjectsPage() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
  const { data: projects } = await supabase.from('projects').select('*, client:clients(company)').eq('org_id', member?.org_id).order('created_at', { ascending: false })
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold" style={{fontFamily:'var(--font-serif)'}}>Projects</h1>
        <Link href="/dashboard/projects/new" className="bg-[#1e5f99] text-white px-4 py-2 rounded-lg text-sm font-bold">+ New Project</Link>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="w-full">
          <thead className="bg-[#0d1b2a] text-white">
            <tr>{['Project','Client','PM','Start','End','Status','Contract Value','Actions'].map(h=><th key={h} className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-widest font-medium">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!projects?.length ? <tr><td colSpan={8} className="px-4 py-16 text-center text-slate-400 font-mono text-sm">No projects. <Link href="/dashboard/projects/new" className="text-[#1e5f99]">Add first →</Link></td></tr>
            : projects.map((p:any) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-bold text-sm">{p.name}</td>
                <td className="px-4 py-3 text-sm">{p.client?.company||'—'}</td>
                <td className="px-4 py-3 text-sm text-slate-500">{p.project_manager||'—'}</td>
                <td className="px-4 py-3 text-xs font-mono text-slate-500">{formatDate(p.start_date)}</td>
                <td className="px-4 py-3 text-xs font-mono text-slate-500">{formatDate(p.end_date)}</td>
                <td className="px-4 py-3"><Badge label={p.status}/></td>
                <td className="px-4 py-3 text-sm font-mono font-bold">{p.contract_value?formatCurrency(p.contract_value,0):'—'}</td>
                <td className="px-4 py-3"><Link href={`/dashboard/projects/${p.id}`} className="text-xs bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg font-bold">Edit</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
