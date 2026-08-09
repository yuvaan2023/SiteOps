import { NextRequest } from 'next/server'
import { runCognitiveLoop } from '@/lib/pcp/engine'
import { resolveCaller } from '@/lib/pcp/org'
import type { PCPEvent, PCPSession } from '@/types/pcp'

// The loop can run for minutes across several cycles; keep the handler
// out of any static-rendering path and give it room.
export const dynamic = 'force-dynamic'
export const maxDuration = 300

export async function POST(req: NextRequest) {
  const caller = await resolveCaller()
  if (!caller) {
    return Response.json({ error: 'Not authenticated' }, { status: 401 })
  }

  const { supabase, user, orgId } = caller
  const { sessionId, message, maxCycles } = await req.json()

  if (!message?.trim()) {
    return Response.json({ error: 'message is required' }, { status: 400 })
  }

  const { data: session } = await supabase
    .from('pcp_sessions')
    .select('*')
    .eq('id', sessionId)
    .eq('org_id', orgId)
    .single()

  if (!session) {
    return Response.json({ error: 'Session not found' }, { status: 404 })
  }

  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false
      const emit = (event: PCPEvent) => {
        if (closed) return
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`))
      }

      try {
        await runCognitiveLoop({
          supabase,
          orgId,
          userId: user.id,
          session: session as PCPSession,
          userMessage: message,
          emit,
          maxCycles: typeof maxCycles === 'number' ? Math.min(maxCycles, 5) : undefined,
        })
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err)
        console.error('PCP loop error:', err)
        emit({ type: 'error', message: detail })
      } finally {
        closed = true
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  })
}
