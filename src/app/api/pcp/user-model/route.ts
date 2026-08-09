import { NextRequest } from 'next/server'
import { resolveCaller } from '@/lib/pcp/org'
import { loadUserModel } from '@/lib/pcp/context'

export const dynamic = 'force-dynamic'

export async function GET() {
  const caller = await resolveCaller()
  if (!caller) return Response.json({ error: 'Not authenticated' }, { status: 401 })

  const facts = await loadUserModel(caller.supabase, caller.orgId, 200)
  return Response.json({ facts })
}

/**
 * Correcting the model by hand. A user-stated correction outranks anything
 * the partner inferred, so it lands at high confidence with source 'stated'.
 */
export async function PATCH(req: NextRequest) {
  const caller = await resolveCaller()
  if (!caller) return Response.json({ error: 'Not authenticated' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  if (!body.id) return Response.json({ error: 'id is required' }, { status: 400 })

  const patch: Record<string, unknown> = { last_seen_at: new Date().toISOString() }
  if (typeof body.value === 'string') {
    patch.value = body.value
    patch.source = 'stated'
    patch.confidence = 0.95
    patch.evidence = 'corrected directly by the user'
  }
  if (typeof body.confidence === 'number') patch.confidence = body.confidence

  const { data, error } = await caller.supabase
    .from('pcp_user_model')
    .update(patch)
    .eq('id', body.id)
    .eq('org_id', caller.orgId)
    .select('*')
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ fact: data })
}

export async function DELETE(req: NextRequest) {
  const caller = await resolveCaller()
  if (!caller) return Response.json({ error: 'Not authenticated' }, { status: 401 })

  const id = req.nextUrl.searchParams.get('id')
  if (!id) return Response.json({ error: 'id is required' }, { status: 400 })

  const { error } = await caller.supabase
    .from('pcp_user_model')
    .delete()
    .eq('id', id)
    .eq('org_id', caller.orgId)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
