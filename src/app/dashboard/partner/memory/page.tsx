import Link from 'next/link'
import { redirect } from 'next/navigation'
import { resolveCaller } from '@/lib/pcp/org'
import { loadUserModel } from '@/lib/pcp/context'
import { MemoryBrowser } from './memory-browser'
import type { PCPKnowledge } from '@/types/pcp'

export const dynamic = 'force-dynamic'

export default async function MemoryPage() {
  const caller = await resolveCaller()
  if (!caller) redirect('/auth/login')

  const [facts, knowledge] = await Promise.all([
    loadUserModel(caller.supabase, caller.orgId, 200),
    caller.supabase
      .from('pcp_knowledge')
      .select('*')
      .eq('org_id', caller.orgId)
      .order('created_at', { ascending: false })
      .limit(100),
  ])

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl text-navy leading-none">Partner Memory</h1>
          <p className="text-[11px] font-mono text-slate-400 mt-1.5 uppercase tracking-widest">
            Living user model · persistent knowledge base
          </p>
        </div>
        <Link
          href="/dashboard/partner"
          className="text-xs font-mono text-brand hover:underline shrink-0 mt-1"
        >
          ← Back to partner
        </Link>
      </header>

      <MemoryBrowser facts={facts} knowledge={(knowledge.data ?? []) as PCPKnowledge[]} />
    </div>
  )
}
