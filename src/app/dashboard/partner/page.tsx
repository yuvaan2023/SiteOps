import { redirect } from 'next/navigation'
import { resolveCaller } from '@/lib/pcp/org'
import { loadBusinessSnapshot, loadUserModel } from '@/lib/pcp/context'
import { PartnerWorkspace } from './partner-workspace'
import type { PCPCycle, PCPMessage, PCPOutput, PCPSession } from '@/types/pcp'

export const dynamic = 'force-dynamic'

export default async function PartnerPage() {
  const caller = await resolveCaller()
  if (!caller) redirect('/auth/login')

  const { supabase, user, orgId } = caller

  // Resume the most recent open session, or open the first one.
  let { data: session } = await supabase
    .from('pcp_sessions')
    .select('*')
    .eq('org_id', orgId)
    .eq('status', 'open')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!session) {
    const { data: created } = await supabase
      .from('pcp_sessions')
      .insert({ org_id: orgId, user_id: user.id, title: 'New session' })
      .select('*')
      .single()
    session = created
  }

  if (!session) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8">
        <h1 className="font-serif text-2xl text-navy mb-2">Cognitive Partner unavailable</h1>
        <p className="text-sm text-slate-500">
          Could not open a session. Run <code className="font-mono">supabase/migrations/002_pcp_schema.sql</code>{' '}
          against your database, then reload.
        </p>
      </div>
    )
  }

  const [messages, cycles, outputs, facts, business] = await Promise.all([
    supabase
      .from('pcp_messages')
      .select('*')
      .eq('session_id', session.id)
      .order('created_at', { ascending: true }),
    supabase
      .from('pcp_cycles')
      .select('*')
      .eq('session_id', session.id)
      .order('created_at', { ascending: true }),
    supabase
      .from('pcp_outputs')
      .select('*')
      .eq('session_id', session.id)
      .order('created_at', { ascending: false }),
    loadUserModel(supabase, orgId, 40),
    loadBusinessSnapshot(supabase, orgId),
  ])

  return (
    <PartnerWorkspace
      session={session as PCPSession}
      initialMessages={(messages.data ?? []) as PCPMessage[]}
      initialCycles={(cycles.data ?? []) as PCPCycle[]}
      initialOutputs={(outputs.data ?? []) as PCPOutput[]}
      facts={facts}
      business={business}
    />
  )
}
