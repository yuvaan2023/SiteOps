import { NextRequest } from 'next/server'
import { resolveCaller } from '@/lib/pcp/org'
import { searchKnowledge } from '@/lib/pcp/context'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const caller = await resolveCaller()
  if (!caller) return Response.json({ error: 'Not authenticated' }, { status: 401 })

  const query = req.nextUrl.searchParams.get('q') ?? ''
  const entries = await searchKnowledge(caller.supabase, caller.orgId, query, 40)
  return Response.json({ entries })
}

/**
 * Manual ingest into the knowledge base. Provenance is required here for the
 * same reason it is required of the engine — an entry without a traceable
 * origin is not knowledge.
 */
export async function POST(req: NextRequest) {
  const caller = await resolveCaller()
  if (!caller) return Response.json({ error: 'Not authenticated' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const title = body.title?.trim()
  const content = body.content?.trim()
  const sourceRef = body.source_ref?.trim()

  if (!title || !content) {
    return Response.json({ error: 'title and content are required' }, { status: 400 })
  }
  if (!sourceRef) {
    return Response.json(
      { error: 'source_ref is required — every entry must carry its origin' },
      { status: 400 },
    )
  }

  const { data, error } = await caller.supabase
    .from('pcp_knowledge')
    .insert({
      org_id: caller.orgId,
      title,
      content,
      summary: body.summary?.trim() || null,
      source_type: body.source_type || 'note',
      source_ref: sourceRef,
      is_primary_source: Boolean(body.is_primary_source),
      confidence: typeof body.confidence === 'number' ? body.confidence : 0.8,
      tags: Array.isArray(body.tags) ? body.tags : [],
      provenance: {
        origin: sourceRef,
        captured_at: new Date().toISOString(),
        captured_by: caller.user.email ?? caller.user.id,
        verification: body.verification?.trim() || 'entered manually by the user',
      },
    })
    .select('*')
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ entry: data })
}
