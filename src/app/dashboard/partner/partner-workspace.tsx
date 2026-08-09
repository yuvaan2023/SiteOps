'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { BusinessSnapshot } from '@/lib/pcp/context'
import { LoopTrace, type LiveCycle } from './loop-trace'
import { OutputCard } from './output-card'
import { WorkspaceRail } from './workspace-rail'
import type {
  PCPCycle,
  PCPEvent,
  PCPFact,
  PCPMessage,
  PCPOutput,
  PCPSession,
} from '@/types/pcp'

interface Props {
  session: PCPSession
  initialMessages: PCPMessage[]
  initialCycles: PCPCycle[]
  initialOutputs: PCPOutput[]
  facts: PCPFact[]
  business: BusinessSnapshot
}

/** One item in the transcript: a user turn, a partner turn, or a loop trace. */
type TranscriptItem =
  | { kind: 'user'; id: string; text: string }
  | { kind: 'partner'; id: string; text: string }
  | { kind: 'cycle'; id: string; cycle: LiveCycle }

export function PartnerWorkspace({
  session: initialSession,
  initialMessages,
  initialCycles,
  initialOutputs,
  facts,
  business,
}: Props) {
  const [session, setSession] = useState(initialSession)
  const [outputs, setOutputs] = useState<PCPOutput[]>(initialOutputs)
  const [input, setInput] = useState('')
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [transcript, setTranscript] = useState<TranscriptItem[]>(() =>
    buildInitialTranscript(initialMessages, initialCycles),
  )

  const bottomRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [transcript, outputs])

  useEffect(() => () => abortRef.current?.abort(), [])

  // ── Apply one streamed loop event to local state ────────────
  const applyEvent = useCallback((event: PCPEvent) => {
    setTranscript((prev) => {
      const next = [...prev]

      const patchLastCycle = (fn: (c: LiveCycle) => LiveCycle) => {
        for (let i = next.length - 1; i >= 0; i--) {
          const item = next[i]
          if (item.kind === 'cycle') {
            next[i] = { ...item, cycle: fn(item.cycle) }
            return
          }
        }
      }

      switch (event.type) {
        case 'cycle_start':
          next.push({
            kind: 'cycle',
            id: event.cycleId,
            cycle: { iteration: event.iteration, phase: 'perception', trace: [] },
          })
          break

        case 'phase':
          patchLastCycle((c) => ({ ...c, phase: event.phase }))
          break

        case 'perception':
          patchLastCycle((c) => ({ ...c, perception: event.data }))
          break

        case 'plan':
          patchLastCycle((c) => ({ ...c, plan: event.data }))
          break

        case 'tool':
          patchLastCycle((c) => ({
            ...c,
            trace: [...c.trace, { kind: 'tool', label: describeTool(event.name, event.input) }],
          }))
          break

        case 'tool_result':
          patchLastCycle((c) => ({
            ...c,
            trace: [...c.trace, { kind: 'tool_result', label: event.summary }],
          }))
          break

        case 'cycle_end':
          patchLastCycle((c) => ({ ...c, stopReason: event.stopReason }))
          break

        case 'text': {
          const last = next[next.length - 1]
          if (last?.kind === 'partner') {
            next[next.length - 1] = { ...last, text: last.text + event.delta }
          } else {
            next.push({ kind: 'partner', id: `live-${Date.now()}`, text: event.delta })
          }
          break
        }
      }

      return next
    })

    if (event.type === 'output') {
      setOutputs((prev) => [event.output, ...prev])
    }
    if (event.type === 'error') {
      setError(event.message)
    }
  }, [])

  // ── Run one turn of the loop ────────────────────────────────
  async function send() {
    const message = input.trim()
    if (!message || running) return

    setError(null)
    setInput('')
    setRunning(true)
    setTranscript((prev) => [...prev, { kind: 'user', id: `u-${Date.now()}`, text: message }])

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const res = await fetch('/api/pcp/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: session.id, message }),
        signal: controller.signal,
      })

      if (!res.ok || !res.body) {
        const detail = await res.json().catch(() => ({ error: res.statusText }))
        throw new Error(detail.error ?? 'The partner could not be reached.')
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      for (;;) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const frames = buffer.split('\n\n')
        buffer = frames.pop() ?? ''

        for (const frame of frames) {
          const line = frame.trim()
          if (!line.startsWith('data:')) continue
          try {
            applyEvent(JSON.parse(line.slice(5).trim()) as PCPEvent)
          } catch {
            // A partial frame at the tail of a chunk — the next read completes it.
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError(err instanceof Error ? err.message : String(err))
      }
    } finally {
      setRunning(false)
      abortRef.current = null
    }
  }

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start">
      {/* ── Main column ─────────────────────────────────────── */}
      <div className="flex-1 min-w-0 space-y-4">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-serif text-2xl text-navy leading-none">Cognitive Partner</h1>
            <p className="text-[11px] font-mono text-slate-400 mt-1.5 uppercase tracking-widest">
              Intelligence amplification loop
              {session.goal ? ` · ${session.goal}` : ''}
            </p>
          </div>
          <NewSessionButton disabled={running} />
        </header>

        {/* Transcript + live loop */}
        <div className="space-y-4">
          {transcript.length === 0 && <EmptyState onPick={setInput} />}

          {transcript.map((item) => {
            if (item.kind === 'user') {
              return (
                <div key={item.id} className="flex justify-end">
                  <div className="max-w-[85%] bg-navy text-white rounded-xl rounded-br-sm px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap">
                    {item.text}
                  </div>
                </div>
              )
            }
            if (item.kind === 'partner') {
              return (
                <div key={item.id} className="max-w-[92%]">
                  <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1.5">
                    Partner
                  </p>
                  <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {item.text}
                  </div>
                </div>
              )
            }
            return (
              <LoopTrace
                key={item.id}
                cycle={item.cycle}
                running={running && !item.cycle.stopReason}
              />
            )
          })}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              <p className="text-xs font-mono text-red-600">{error}</p>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <div className="sticky bottom-0 bg-slate-50 pt-2 pb-1">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-3">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault()
                  void send()
                }
              }}
              placeholder="Give the partner something to think about…"
              rows={3}
              disabled={running}
              className="w-full text-sm resize-y focus:outline-none disabled:opacity-60 min-h-[64px]"
            />
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="text-[10px] font-mono text-slate-400">
                {running ? 'Loop running — perceiving, planning, acting…' : '⌘↵ to send'}
              </span>
              <Button onClick={() => void send()} disabled={running || !input.trim()} size="sm">
                {running ? 'Thinking…' : 'Send'}
              </Button>
            </div>
          </div>
        </div>

        {/* ── Outputs ──────────────────────────────────────── */}
        {outputs.length > 0 && (
          <section className="space-y-3 pt-2">
            <h2 className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-[0.15em]">
              Outputs · {outputs.length}
            </h2>
            {outputs.map((o) => (
              <OutputCard key={o.id} output={o} />
            ))}
          </section>
        )}
      </div>

      <WorkspaceRail
        session={session}
        facts={facts}
        business={business}
        onSessionChange={setSession}
      />
    </div>
  )
}

// ── Helpers ───────────────────────────────────────────────────

function buildInitialTranscript(messages: PCPMessage[], cycles: PCPCycle[]): TranscriptItem[] {
  const items: TranscriptItem[] = messages.map((m) => ({
    kind: m.role === 'user' ? ('user' as const) : ('partner' as const),
    id: m.id,
    text: m.content,
  }))

  // Completed cycles render collapsed at the end so past reasoning stays
  // inspectable without interleaving guesswork into the transcript order.
  for (const c of cycles) {
    items.push({
      kind: 'cycle',
      id: c.id,
      cycle: {
        iteration: c.iteration,
        phase: 'action',
        perception: c.perception?.observations
          ? {
              observations: c.perception.observations ?? [],
              gaps: c.perception.gaps ?? [],
              relevant_knowledge: c.perception.relevant_knowledge ?? [],
            }
          : undefined,
        plan: c.plan?.goal
          ? { goal: c.plan.goal, steps: c.plan.steps ?? [], risks: c.plan.risks ?? [] }
          : undefined,
        trace: (c.action?.tools_called ?? []).map((t) => ({
          kind: 'tool' as const,
          label: describeTool(t.name, t.input),
        })),
        stopReason: c.stop_reason ?? 'complete',
      },
    })
  }

  return items
}

function describeTool(name: string, input: unknown): string {
  const i = (input ?? {}) as Record<string, unknown>
  switch (name) {
    case 'search_knowledge':
      return `search knowledge base — "${i.query}"`
    case 'save_knowledge':
      return `save to knowledge base — "${i.title}"`
    case 'update_user_model':
      return `update user model — ${i.kind}/${i.key}`
    case 'query_business_data':
      return `read ${i.table}${i.filter_column ? ` where ${i.filter_column}=${i.filter_value}` : ''}`
    case 'emit_output':
      return `emit ${i.kind} — "${i.title}"`
    default:
      return name
  }
}

function NewSessionButton({ disabled }: { disabled: boolean }) {
  const [creating, setCreating] = useState(false)

  async function create() {
    setCreating(true)
    try {
      await fetch('/api/pcp/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'New session' }),
      })
      window.location.reload()
    } finally {
      setCreating(false)
    }
  }

  return (
    <Button variant="ghost" size="sm" onClick={() => void create()} disabled={disabled || creating}>
      {creating ? 'Opening…' : 'New session'}
    </Button>
  )
}

const PROMPTS = [
  'Look at my overdue invoices and tell me what I am actually avoiding.',
  'Which of my active projects is most likely to lose money, and on what evidence?',
  'I want to raise my quoting margin. Argue me out of it, then help me do it properly.',
]

function EmptyState({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6">
      <h2 className="font-serif text-xl text-navy mb-1.5">A partner, not an assistant</h2>
      <p className="text-sm text-slate-500 leading-relaxed mb-4 max-w-2xl">
        Every turn runs an explicit loop — perceive, plan, act — grounded in your live business
        records and a knowledge base that carries its provenance. It will disagree with you when it
        has reason to.
      </p>
      <div className="space-y-2">
        {PROMPTS.map((p) => (
          <button
            key={p}
            onClick={() => onPick(p)}
            className={cn(
              'block w-full text-left text-xs px-3 py-2.5 rounded-lg border border-slate-200',
              'text-slate-600 hover:border-brand hover:text-brand transition-colors',
            )}
          >
            {p}
          </button>
        ))}
      </div>
    </div>
  )
}
