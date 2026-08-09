import { NextRequest } from 'next/server'
import { resolveCaller } from '@/lib/pcp/org'

export const dynamic = 'force-dynamic'

const RATINGS = ['useful', 'not_useful', 'wrong', 'reframed_me'] as const

/**
 * The compounding feedback loop's write path. A rating both records the
 * judgement and moves the output's status, so later turns see what landed.
 */
export async function POST(req: NextRequest) {
  const caller = await resolveCaller()
  if (!caller) return Response.json({ error: 'Not authenticated' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const { output_id: outputId, rating, note } = body

  if (!outputId) return Response.json({ error: 'output_id is required' }, { status: 400 })
  if (!RATINGS.includes(rating)) {
    return Response.json({ error: `rating must be one of ${RATINGS.join(', ')}` }, { status: 400 })
  }

  const { data: output } = await caller.supabase
    .from('pcp_outputs')
    .select('id, session_id')
    .eq('id', outputId)
    .eq('org_id', caller.orgId)
    .single()

  if (!output) return Response.json({ error: 'Output not found' }, { status: 404 })

  const { error } = await caller.supabase.from('pcp_feedback').insert({
    org_id: caller.orgId,
    output_id: outputId,
    session_id: output.session_id,
    rating,
    note: note?.trim() || null,
  })

  if (error) return Response.json({ error: error.message }, { status: 500 })

  await caller.supabase
    .from('pcp_outputs')
    .update({ status: rating === 'useful' || rating === 'reframed_me' ? 'accepted' : 'dismissed' })
    .eq('id', outputId)
    .eq('org_id', caller.orgId)

  return Response.json({ ok: true })
}
