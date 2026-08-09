import type { NextRequest } from 'next/server'
import { resolveCaller } from '@/lib/pcp/org'

export const dynamic = 'force-dynamic'

/** Reads the full workspace: session, transcript, cycles and outputs. */
export async function GET(_req: NextRequest, ctx: RouteContext<'/api/pcp/sessions/[id]'>) {
  const caller = await resolveCaller()
  if (!caller) return Response.json({ error: 'Not authenticated' }, { status: 401 })

  const { id } = await ctx.params
  const { supabase, orgId } = caller

  const [session, messages, cycles, outputs] = await Promise.all([
    supabase.from('pcp_sessions').select('*').eq('id', id).eq('org_id', orgId).single(),
    supabase
      .from('pcp_messages')
      .select('*')
      .eq('session_id', id)
      .order('created_at', { ascending: true }),
    supabase
      .from('pcp_cycles')
      .select('*')
      .eq('session_id', id)
      .order('created_at', { ascending: true }),
    supabase
      .from('pcp_outputs')
      .select('*')
      .eq('session_id', id)
      .order('created_at', { ascending: false }),
  ])

  if (!session.data) return Response.json({ error: 'Session not found' }, { status: 404 })

  return Response.json({
    session: session.data,
    messages: messages.data ?? [],
    cycles: cycles.data ?? [],
    outputs: outputs.data ?? [],
  })
}

/** Updates the dynamic workspace: goal, active lenses, scratch, title. */
export async function PATCH(req: NextRequest, ctx: RouteContext<'/api/pcp/sessions/[id]'>) {
  const caller = await resolveCaller()
  if (!caller) return Response.json({ error: 'Not authenticated' }, { status: 401 })

  const { id } = await ctx.params
  const body = await req.json().catch(() => ({}))

  const patch: Record<string, unknown> = {}
  if (typeof body.title === 'string') patch.title = body.title
  if (typeof body.goal === 'string' || body.goal === null) patch.goal = body.goal
  if (typeof body.scratch === 'string' || body.scratch === null) patch.scratch = body.scratch
  if (Array.isArray(body.active_lenses)) patch.active_lenses = body.active_lenses
  if (body.status === 'open' || body.status === 'closed') patch.status = body.status

  if (Object.keys(patch).length === 0) {
    return Response.json({ error: 'Nothing to update' }, { status: 400 })
  }

  const { data, error } = await caller.supabase
    .from('pcp_sessions')
    .update(patch)
    .eq('id', id)
    .eq('org_id', caller.orgId)
    .select('*')
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ session: data })
}
