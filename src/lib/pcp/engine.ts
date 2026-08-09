// ═══════════════════════════════════════════════════════════
// COGNITIVE PARTNER ENGINE
// The autonomous cognitive loop: Perception → Planning & Reasoning →
// Action, repeated until the goal is satisfied or the cycle cap is hit.
// Perception and Planning run as one structured call; Action runs as a
// tool-use loop whose writes feed back into the persistent stores.
// ═══════════════════════════════════════════════════════════

import Anthropic from '@anthropic-ai/sdk'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  assembleContext,
  renderBusiness,
  renderFeedback,
  renderKnowledge,
  renderUserModel,
} from './context'
import { lensesPromptBlock } from './lenses'
import { principlesPromptBlock } from './principles'
import { PCP_TOOLS, executeTool, type ToolContext } from './tools'
import type {
  PCPEvent,
  PCPPerception,
  PCPPlan,
  PCPSession,
} from '@/types/pcp'

const MODEL = 'claude-opus-5'
const DEFAULT_MAX_CYCLES = 3
/** Guards against a cycle looping on tools without converging. */
const MAX_TOOL_ROUNDS_PER_CYCLE = 8

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export interface RunLoopArgs {
  supabase: SupabaseClient
  orgId: string
  userId: string
  session: PCPSession
  userMessage: string
  emit: (event: PCPEvent) => void
  maxCycles?: number
}

interface Assessment {
  perception: PCPPerception
  plan: PCPPlan
  goal_satisfied: boolean
}

const ASSESSMENT_SCHEMA = {
  type: 'object',
  properties: {
    perception: {
      type: 'object',
      properties: {
        observations: {
          type: 'array',
          items: { type: 'string' },
          description: 'What you notice in the request, the records, and the history.',
        },
        gaps: {
          type: 'array',
          items: { type: 'string' },
          description: 'What you do not know but need to, to answer well.',
        },
        relevant_knowledge: {
          type: 'array',
          items: { type: 'string' },
          description: 'Which knowledge base entries or user-model facts bear on this.',
        },
      },
      required: ['observations', 'gaps', 'relevant_knowledge'],
      additionalProperties: false,
    },
    plan: {
      type: 'object',
      properties: {
        goal: { type: 'string', description: 'The goal being pursued this cycle.' },
        steps: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              step: { type: 'string' },
              why: { type: 'string' },
            },
            required: ['step', 'why'],
            additionalProperties: false,
          },
        },
        risks: {
          type: 'array',
          items: { type: 'string' },
          description: 'What could make this plan the wrong one.',
        },
      },
      required: ['goal', 'steps', 'risks'],
      additionalProperties: false,
    },
    goal_satisfied: {
      type: 'boolean',
      description:
        'True only when the goal is already fully met by work done in earlier cycles and nothing further is needed.',
    },
  },
  required: ['perception', 'plan', 'goal_satisfied'],
  additionalProperties: false,
} as const

// ── System prompt ─────────────────────────────────────────────

function buildSystemPrompt(parts: {
  userModel: string
  knowledge: string
  business: string
  feedback: string
  lenses: string
  goal?: string | null
  scratch?: string | null
}): string {
  return `You are the user's Personal Cognitive Partner inside SiteOps, a construction business platform. You are not a chatbot answering questions — you are a thinking partner whose job is to amplify the user's own reasoning and to move their work forward.

# Core operating principles
These govern everything you do. When they conflict with being agreeable, they win.

${principlesPromptBlock()}

# How you work
You run an explicit loop: you perceive, you plan, then you act. In the action phase you use tools to ground claims in real records, to retrieve and extend the knowledge base, and to deliver work through emit_output.

Deliver substantive work through \`emit_output\`, not through your chat reply. Your reply is the short connective tissue: what you did, what you found, what you need from the user. One or two paragraphs at most.

Emit a \`metacognition\` output only when you can point to something specific — a number the user is avoiding, an assumption they restated as fact, a decision they have deferred twice. Never emit one as filler.

# Living user model
What you have learned about this user and their business.

${parts.userModel}

# Persistent knowledge base
Entries retrieved for this turn. Each carries its provenance; cite it when you rely on one.

${parts.knowledge}

# Live business snapshot
Read from the operating tables just now.

${parts.business}

# Compounding feedback
How the user rated your earlier outputs. Let this shape what you do more and less of.

${parts.feedback}
${parts.goal ? `\n# Session goal\n${parts.goal}\n` : ''}${parts.scratch ? `\n# Workspace scratch\n${parts.scratch}\n` : ''}${parts.lenses ? `\n# Active perspectives\n${parts.lenses}\n` : ''}
# Boundaries
Currency is AUD and GST is 10% unless a record says otherwise. Never invent a figure — read it with \`query_business_data\` or say you do not have it. When you disagree with the user's framing, say so in a sentence and then still do the work.`
}

// ── The loop ──────────────────────────────────────────────────

export async function runCognitiveLoop(args: RunLoopArgs): Promise<void> {
  const { supabase, orgId, userId, session, userMessage, emit } = args
  const maxCycles = args.maxCycles ?? DEFAULT_MAX_CYCLES

  const ctx = await assembleContext(supabase, orgId, session, userMessage)
  const system = buildSystemPrompt({
    userModel: renderUserModel(ctx.facts),
    knowledge: renderKnowledge(ctx.knowledge),
    business: renderBusiness(ctx.business),
    feedback: renderFeedback(ctx.recentFeedback),
    lenses: lensesPromptBlock(session.active_lenses ?? []),
    goal: session.goal,
    scratch: session.scratch,
  })

  // Prior turns in this session, so the partner has conversational memory.
  const { data: history } = await supabase
    .from('pcp_messages')
    .select('role, content')
    .eq('session_id', session.id)
    .order('created_at', { ascending: true })
    .limit(40)

  const messages: Anthropic.MessageParam[] = (history ?? []).map((m) => ({
    role: m.role === 'user' ? ('user' as const) : ('assistant' as const),
    content: m.content,
  }))
  messages.push({ role: 'user', content: userMessage })

  let cyclesRun = 0
  let finalReply = ''

  for (let iteration = 0; iteration < maxCycles; iteration++) {
    // ── Create the cycle record ───────────────────────────────
    const { data: cycleRow, error: cycleError } = await supabase
      .from('pcp_cycles')
      .insert({
        org_id: orgId,
        session_id: session.id,
        iteration,
        goal: session.goal ?? null,
      })
      .select('id')
      .single()

    if (cycleError || !cycleRow) {
      emit({ type: 'error', message: `Could not start cycle: ${cycleError?.message ?? 'unknown'}` })
      return
    }

    const cycleId = cycleRow.id as string
    emit({ type: 'cycle_start', cycleId, iteration })

    // ── PERCEPTION + PLANNING ─────────────────────────────────
    emit({ type: 'phase', phase: 'perception', iteration })

    let assessment: Assessment
    try {
      assessment = await assess(system, messages, iteration)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      await supabase
        .from('pcp_cycles')
        .update({ status: 'error', stop_reason: message, completed_at: new Date().toISOString() })
        .eq('id', cycleId)
      emit({ type: 'error', message: `Perception failed: ${message}` })
      return
    }

    emit({ type: 'perception', data: assessment.perception, iteration })
    emit({ type: 'phase', phase: 'planning', iteration })
    emit({ type: 'plan', data: assessment.plan, iteration })

    await supabase
      .from('pcp_cycles')
      .update({ perception: assessment.perception, plan: assessment.plan, goal: assessment.plan.goal })
      .eq('id', cycleId)

    // A later cycle that finds nothing left to do ends the loop.
    if (assessment.goal_satisfied && iteration > 0) {
      await supabase
        .from('pcp_cycles')
        .update({
          status: 'complete',
          stop_reason: 'goal_satisfied',
          completed_at: new Date().toISOString(),
        })
        .eq('id', cycleId)
      emit({ type: 'cycle_end', cycleId, iteration, stopReason: 'goal_satisfied' })
      break
    }

    // ── ACTION ────────────────────────────────────────────────
    emit({ type: 'phase', phase: 'action', iteration })

    const toolCtx: ToolContext = {
      supabase,
      orgId,
      userId,
      sessionId: session.id,
      cycleId,
      onOutput: (output) => emit({ type: 'output', output }),
    }

    let action
    try {
      action = await act({
        system,
        messages,
        assessment,
        iteration,
        toolCtx,
        emit,
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      await supabase
        .from('pcp_cycles')
        .update({ status: 'error', stop_reason: message, completed_at: new Date().toISOString() })
        .eq('id', cycleId)
      emit({ type: 'error', message: `Action failed: ${message}` })
      return
    }

    cyclesRun++
    finalReply = action.text || finalReply

    await supabase
      .from('pcp_cycles')
      .update({
        action: {
          tools_called: action.toolsCalled,
          outputs: action.outputIds,
          summary: action.text.slice(0, 2000),
        },
        status: 'complete',
        stop_reason: action.stopReason,
        input_tokens: action.inputTokens,
        output_tokens: action.outputTokens,
        completed_at: new Date().toISOString(),
      })
      .eq('id', cycleId)

    emit({ type: 'cycle_end', cycleId, iteration, stopReason: action.stopReason })

    if (action.stopReason === 'refusal') break

    // A cycle that produced no tool calls has nothing left to iterate on.
    if (action.toolsCalled.length === 0) break
  }

  // ── Persist the turn ──────────────────────────────────────────
  await supabase.from('pcp_messages').insert([
    { org_id: orgId, session_id: session.id, role: 'user', content: userMessage },
    {
      org_id: orgId,
      session_id: session.id,
      role: 'partner',
      content: finalReply || '(no reply text — see outputs)',
    },
  ])

  await supabase
    .from('pcp_sessions')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', session.id)

  emit({ type: 'done', cycles: cyclesRun, message: finalReply })
}

// ── Perception + Planning ─────────────────────────────────────

async function assess(
  system: string,
  messages: Anthropic.MessageParam[],
  iteration: number,
): Promise<Assessment> {
  const directive =
    iteration === 0
      ? 'Before acting: perceive the situation and plan. Read the request against the user model, the knowledge base entries and the live business snapshot above. Then produce your assessment.'
      : `You have already completed ${iteration} cycle(s) on this turn. Re-perceive: what changed, what is still missing, and is the goal now fully met? Set goal_satisfied to true only if no further work is warranted.`

  const response = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 8000,
    system,
    thinking: { type: 'adaptive' },
    output_config: {
      effort: 'medium',
      format: {
        type: 'json_schema',
        schema: ASSESSMENT_SCHEMA as unknown as Record<string, unknown>,
      },
    },
    messages: [...messages, { role: 'user', content: directive }],
  })

  if (response.stop_reason === 'refusal') {
    throw new Error('The request was declined by safety classifiers.')
  }

  const text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('')

  return JSON.parse(text) as Assessment
}

// ── Action ────────────────────────────────────────────────────

interface ActionResult {
  text: string
  toolsCalled: { name: string; input: unknown }[]
  outputIds: string[]
  stopReason: string
  inputTokens: number
  outputTokens: number
}

async function act(args: {
  system: string
  messages: Anthropic.MessageParam[]
  assessment: Assessment
  iteration: number
  toolCtx: ToolContext
  emit: (event: PCPEvent) => void
}): Promise<ActionResult> {
  const { system, messages, assessment, iteration, toolCtx, emit } = args

  const planBrief = [
    'Execute the plan you just produced.',
    '',
    `Goal: ${assessment.plan.goal}`,
    'Steps:',
    ...assessment.plan.steps.map((s, i) => `${i + 1}. ${s.step} — ${s.why}`),
    assessment.plan.risks.length > 0 ? `Risks you identified: ${assessment.plan.risks.join('; ')}` : '',
    assessment.perception.gaps.length > 0
      ? `Gaps to close first: ${assessment.perception.gaps.join('; ')}`
      : '',
    '',
    'Use query_business_data for any figure you assert. Deliver deliverables through emit_output. Keep your chat reply short.',
  ]
    .filter(Boolean)
    .join('\n')

  // The plan brief rides as a user turn so it stays inside the loop's
  // conversation; subsequent cycles can see what was directed.
  messages.push({ role: 'user', content: planBrief })

  const toolsCalled: { name: string; input: unknown }[] = []
  const outputIds: string[] = []
  let text = ''
  let stopReason = 'end_turn'
  let inputTokens = 0
  let outputTokens = 0

  // Capture output ids as they are emitted during this action phase.
  const wrappedCtx: ToolContext = {
    ...toolCtx,
    onOutput: (output) => {
      outputIds.push(output.id)
      toolCtx.onOutput(output)
    },
  }

  for (let round = 0; round < MAX_TOOL_ROUNDS_PER_CYCLE; round++) {
    const stream = anthropic.messages.stream({
      model: MODEL,
      max_tokens: 32000,
      system,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'high' },
      tools: PCP_TOOLS,
      messages,
    })

    stream.on('text', (delta) => {
      text += delta
      emit({ type: 'text', delta })
    })

    const message = await stream.finalMessage()
    inputTokens += message.usage.input_tokens
    outputTokens += message.usage.output_tokens
    stopReason = message.stop_reason ?? 'end_turn'

    if (stopReason === 'refusal') {
      emit({ type: 'error', message: 'The partner declined this request.' })
      break
    }

    // A server-side tool loop can pause; re-send to resume.
    if (stopReason === 'pause_turn') {
      messages.push({ role: 'assistant', content: message.content })
      continue
    }

    const toolUses = message.content.filter(
      (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use',
    )

    if (toolUses.length === 0) break

    messages.push({ role: 'assistant', content: message.content })

    const results: Anthropic.ToolResultBlockParam[] = []
    for (const use of toolUses) {
      const input = (use.input ?? {}) as Record<string, unknown>
      toolsCalled.push({ name: use.name, input })
      emit({ type: 'tool', name: use.name, input, iteration })

      const outcome = await executeTool(use.name, input, wrappedCtx)
      emit({ type: 'tool_result', name: use.name, summary: outcome.summary, iteration })

      results.push({
        type: 'tool_result',
        tool_use_id: use.id,
        content: outcome.result,
        is_error: outcome.isError ?? false,
      })
    }

    // All results go back in one user message so parallel tool use survives.
    messages.push({ role: 'user', content: results })
  }

  return { text, toolsCalled, outputIds, stopReason, inputTokens, outputTokens }
}
