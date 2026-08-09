import { NextRequest } from 'next/server'
import { resolveCaller } from '@/lib/pcp/org'

export const dynamic = 'force-dynamic'

export async function GET() {
  const caller = await resolveCaller()
  if (!caller) return Response.json({ error: 'Not authenticated' }, { status: 401 })

  const { data, error } = await caller.supabase
    .from('pcp_sessions')
    .select('*')
    .eq('org_id', caller.orgId)
    .order('updated_at', { ascending: false })
    .limit(30)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ sessions: data })
}

export async function POST(req: NextRequest) {
  const caller = await resolveCaller()
  if (!caller) return Response.json({ error: 'Not authenticated' }, { status: 401 })

  const body = await req.json().catch(() => ({}))

  const { data, error } = await caller.supabase
    .from('pcp_sessions')
    .insert({
      org_id: caller.orgId,
      user_id: caller.user.id,
      title: body.title?.trim() || 'New session',
      goal: body.goal?.trim() || null,
      active_lenses: Array.isArray(body.active_lenses) ? body.active_lenses : [],
    })
    .select('*')
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ session: data })
}
