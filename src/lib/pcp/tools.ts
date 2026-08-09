// ═══════════════════════════════════════════════════════════
// ENGINE TOOLS
// The Action phase of the loop acts through these. Two of them
// (save_knowledge, update_user_model) are how the compounding feedback
// loop writes back into the persistent stores; emit_output is how the
// four output classes reach the user.
// ═══════════════════════════════════════════════════════════

import type Anthropic from '@anthropic-ai/sdk'
import type { SupabaseClient } from '@supabase/supabase-js'
import { searchKnowledge } from './context'
import type { PCPOutput, PCPOutputKind } from '@/types/pcp'

export interface ToolContext {
  supabase: SupabaseClient
  orgId: string
  userId: string
  sessionId: string
  cycleId: string
  /** Called whenever a tool produces a user-visible output. */
  onOutput: (output: PCPOutput) => void
}

export interface ToolOutcome {
  /** Text returned to the model as the tool_result. */
  result: string
  /** Short human-readable line for the loop trace in the UI. */
  summary: string
  isError?: boolean
}

/** Tables the partner may read. Anything else is refused. */
const READABLE_TABLES = [
  'clients',
  'contacts',
  'projects',
  'quotes',
  'invoices',
  'expenses',
  'timesheets',
  'purchase_orders',
] as const

export const PCP_TOOLS: Anthropic.Tool[] = [
  {
    name: 'search_knowledge',
    description:
      'Search the persistent knowledge base for entries relevant to a question. Use this before answering anything that the organisation may already have recorded — prior decisions, rates, supplier terms, site conditions, lessons learned. Returns entries with their provenance so you can cite where a claim came from.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keywords or a natural-language question.' },
        limit: { type: 'integer', description: 'Maximum entries to return (default 8).' },
      },
      required: ['query'],
    },
  },
  {
    name: 'save_knowledge',
    description:
      'Write a durable entry into the persistent knowledge base. Use this when a fact is worth keeping beyond this session: a rate that was confirmed, a decision and its reasoning, a supplier term, a lesson from a completed job. Provenance is mandatory — record where the claim came from and how it was checked. Do not save speculation, and do not duplicate an entry that search_knowledge already returned; the entry is visible to the whole organisation.',
    input_schema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Short, specific title.' },
        content: { type: 'string', description: 'The knowledge itself, in full.' },
        summary: { type: 'string', description: 'One-sentence summary for retrieval.' },
        source_type: {
          type: 'string',
          enum: ['note', 'document', 'url', 'business_data', 'conversation'],
          description: 'What kind of source this came from.',
        },
        source_ref: {
          type: 'string',
          description: 'Specific origin: a table name, invoice number, URL, or document name.',
        },
        is_primary_source: {
          type: 'boolean',
          description: 'True only when the content is the original record, not a summary of one.',
        },
        verification: {
          type: 'string',
          description: 'How the claim was checked — e.g. "read from invoices table", "user stated directly".',
        },
        confidence: { type: 'number', description: '0 to 1.' },
        tags: { type: 'array', items: { type: 'string' } },
      },
      required: ['title', 'content', 'source_type', 'verification'],
    },
  },
  {
    name: 'update_user_model',
    description:
      "Record something durable you have learned about the user or their business: a working context, a recurring pattern, a stated goal, a preference. Re-recording an existing key updates it and raises its confidence rather than duplicating it. Use this sparingly and only for things that will still be true next month — not for the content of the current question.",
    input_schema: {
      type: 'object',
      properties: {
        kind: {
          type: 'string',
          enum: ['context', 'history', 'pattern', 'goal', 'preference'],
        },
        key: {
          type: 'string',
          description: 'Stable identifier, e.g. "primary_trade" or "quote_margin_target".',
        },
        value: { type: 'string', description: 'What you now believe.' },
        evidence: { type: 'string', description: 'What made you believe it.' },
        source: { type: 'string', enum: ['inferred', 'stated', 'observed'] },
        confidence: { type: 'number', description: '0 to 1.' },
      },
      required: ['kind', 'key', 'value', 'evidence', 'source'],
    },
  },
  {
    name: 'query_business_data',
    description:
      `Read live rows from the operating business. Allowed tables: ${READABLE_TABLES.join(', ')}. Use this to ground any claim about money, schedule, or workload in the actual records rather than in the summary you were given. Read-only.`,
    input_schema: {
      type: 'object',
      properties: {
        table: { type: 'string', enum: [...READABLE_TABLES] },
        columns: {
          type: 'string',
          description: 'Comma-separated column list, or "*" for all.',
        },
        filter_column: { type: 'string', description: 'Optional column to filter on.' },
        filter_value: { type: 'string', description: 'Value the filter column must equal.' },
        order_by: { type: 'string', description: 'Optional column to sort by, descending.' },
        limit: { type: 'integer', description: 'Maximum rows (default 20, cap 100).' },
      },
      required: ['table'],
    },
  },
  {
    name: 'emit_output',
    description:
      'Deliver a discrete piece of work to the user. Four kinds:\n' +
      '- "content": created or transformed material — prose, code, a data table, a rewritten quote scope.\n' +
      '- "plan": an executable plan or experiment — steps, owners, checkpoints.\n' +
      '- "suggestion": a proactive reframe, a next step, or an alternative the user did not ask for but should see.\n' +
      '- "metacognition": feedback about the user\'s own reasoning — a bias you can evidence, a stuck point, a question they are avoiding. Only emit this when you can point to something specific in what they said or in their records.\n' +
      'Emit each distinct deliverable separately rather than bundling them.',
    input_schema: {
      type: 'object',
      properties: {
        kind: {
          type: 'string',
          enum: ['content', 'plan', 'suggestion', 'metacognition'],
        },
        title: { type: 'string' },
        body: { type: 'string', description: 'The deliverable itself.' },
        format: { type: 'string', enum: ['markdown', 'code', 'json', 'table'] },
        principle: {
          type: 'string',
          description:
            'Which core operating principle drove this: truth_seeking, high_agency, intellectual_courage, or provenance.',
        },
      },
      required: ['kind', 'title', 'body'],
    },
  },
]

// ── Execution ─────────────────────────────────────────────────

export async function executeTool(
  name: string,
  input: Record<string, unknown>,
  ctx: ToolContext,
): Promise<ToolOutcome> {
  try {
    switch (name) {
      case 'search_knowledge':
        return await runSearchKnowledge(input, ctx)
      case 'save_knowledge':
        return await runSaveKnowledge(input, ctx)
      case 'update_user_model':
        return await runUpdateUserModel(input, ctx)
      case 'query_business_data':
        return await runQueryBusinessData(input, ctx)
      case 'emit_output':
        return await runEmitOutput(input, ctx)
      default:
        return { result: `Unknown tool: ${name}`, summary: `unknown tool ${name}`, isError: true }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return { result: `Tool ${name} failed: ${message}`, summary: `${name} failed`, isError: true }
  }
}

async function runSearchKnowledge(
  input: Record<string, unknown>,
  ctx: ToolContext,
): Promise<ToolOutcome> {
  const query = String(input.query ?? '')
  const limit = Math.min(Number(input.limit ?? 8), 20)
  const entries = await searchKnowledge(ctx.supabase, ctx.orgId, query, limit)

  if (entries.length === 0) {
    return {
      result: `No knowledge base entries matched "${query}".`,
      summary: `searched KB for "${query}" — no matches`,
    }
  }

  const result = entries
    .map(
      (e) =>
        `[${e.id.slice(0, 8)}] ${e.title}\n  origin: ${e.provenance?.origin ?? e.source_ref ?? e.source_type}` +
        ` | verification: ${e.provenance?.verification ?? 'unrecorded'} | confidence: ${e.confidence}\n  ${e.content.slice(0, 800)}`,
    )
    .join('\n\n')

  return { result, summary: `searched KB for "${query}" — ${entries.length} match(es)` }
}

async function runSaveKnowledge(
  input: Record<string, unknown>,
  ctx: ToolContext,
): Promise<ToolOutcome> {
  const title = String(input.title ?? '').trim()
  const content = String(input.content ?? '').trim()
  const verification = String(input.verification ?? '').trim()

  if (!title || !content) {
    return { result: 'title and content are required.', summary: 'save rejected', isError: true }
  }
  // Provenance is a core operating principle, enforced here rather than trusted.
  if (!verification) {
    return {
      result: 'Refused: provenance is mandatory. Supply "verification" describing how this was checked.',
      summary: 'save rejected — no provenance',
      isError: true,
    }
  }

  const { data, error } = await ctx.supabase
    .from('pcp_knowledge')
    .insert({
      org_id: ctx.orgId,
      title,
      content,
      summary: input.summary ? String(input.summary) : null,
      source_type: String(input.source_type ?? 'note'),
      source_ref: input.source_ref ? String(input.source_ref) : null,
      is_primary_source: Boolean(input.is_primary_source),
      confidence: clamp01(Number(input.confidence ?? 0.7)),
      tags: Array.isArray(input.tags) ? input.tags.map(String) : [],
      session_id: ctx.sessionId,
      provenance: {
        origin: input.source_ref ? String(input.source_ref) : String(input.source_type ?? 'note'),
        captured_at: new Date().toISOString(),
        captured_by: 'pcp_engine',
        verification,
      },
    })
    .select('id')
    .single()

  if (error) {
    return { result: `Could not save: ${error.message}`, summary: 'KB write failed', isError: true }
  }

  return {
    result: `Saved to knowledge base as [${String(data.id).slice(0, 8)}].`,
    summary: `saved "${title}" to knowledge base`,
  }
}

async function runUpdateUserModel(
  input: Record<string, unknown>,
  ctx: ToolContext,
): Promise<ToolOutcome> {
  const key = String(input.key ?? '').trim()
  const kind = String(input.kind ?? 'context')
  const value = String(input.value ?? '').trim()

  if (!key || !value) {
    return { result: 'key and value are required.', summary: 'user model write rejected', isError: true }
  }

  const { data: existing } = await ctx.supabase
    .from('pcp_user_model')
    .select('id, times_observed, confidence')
    .eq('org_id', ctx.orgId)
    .eq('kind', kind)
    .eq('key', key)
    .maybeSingle()

  const stated = String(input.source ?? 'inferred') === 'stated'
  const proposed = clamp01(Number(input.confidence ?? (stated ? 0.9 : 0.6)))

  if (existing) {
    // Re-observation reinforces rather than duplicates.
    const reinforced = clamp01(Math.max(proposed, Number(existing.confidence) + 0.05))
    await ctx.supabase
      .from('pcp_user_model')
      .update({
        value,
        evidence: input.evidence ? String(input.evidence) : null,
        source: String(input.source ?? 'inferred'),
        confidence: reinforced,
        times_observed: Number(existing.times_observed) + 1,
        last_seen_at: new Date().toISOString(),
        session_id: ctx.sessionId,
      })
      .eq('id', existing.id)

    return {
      result: `Updated user model fact "${key}" (confidence now ${reinforced.toFixed(2)}).`,
      summary: `updated user model: ${key}`,
    }
  }

  const { error } = await ctx.supabase.from('pcp_user_model').insert({
    org_id: ctx.orgId,
    user_id: ctx.userId,
    kind,
    key,
    value,
    evidence: input.evidence ? String(input.evidence) : null,
    source: String(input.source ?? 'inferred'),
    confidence: proposed,
    session_id: ctx.sessionId,
  })

  if (error) {
    return { result: `Could not write: ${error.message}`, summary: 'user model write failed', isError: true }
  }

  return { result: `Recorded user model fact "${key}".`, summary: `learned: ${key}` }
}

async function runQueryBusinessData(
  input: Record<string, unknown>,
  ctx: ToolContext,
): Promise<ToolOutcome> {
  const table = String(input.table ?? '')
  if (!READABLE_TABLES.includes(table as (typeof READABLE_TABLES)[number])) {
    return {
      result: `Table "${table}" is not readable. Allowed: ${READABLE_TABLES.join(', ')}.`,
      summary: `refused read of ${table}`,
      isError: true,
    }
  }

  const columns = input.columns ? String(input.columns) : '*'
  const limit = Math.min(Number(input.limit ?? 20), 100)

  let query = ctx.supabase.from(table).select(columns).eq('org_id', ctx.orgId).limit(limit)

  if (input.filter_column && input.filter_value !== undefined) {
    query = query.eq(String(input.filter_column), String(input.filter_value))
  }
  if (input.order_by) {
    query = query.order(String(input.order_by), { ascending: false })
  }

  const { data, error } = await query
  if (error) {
    return { result: `Query failed: ${error.message}`, summary: `${table} query failed`, isError: true }
  }

  const rows = data ?? []
  return {
    result: `${rows.length} row(s) from ${table}:\n${JSON.stringify(rows, null, 2)}`,
    summary: `read ${rows.length} row(s) from ${table}`,
  }
}

async function runEmitOutput(
  input: Record<string, unknown>,
  ctx: ToolContext,
): Promise<ToolOutcome> {
  const kind = String(input.kind ?? 'content') as PCPOutputKind
  const title = String(input.title ?? '').trim()
  const body = String(input.body ?? '').trim()

  if (!title || !body) {
    return { result: 'title and body are required.', summary: 'output rejected', isError: true }
  }

  const { data, error } = await ctx.supabase
    .from('pcp_outputs')
    .insert({
      org_id: ctx.orgId,
      session_id: ctx.sessionId,
      cycle_id: ctx.cycleId,
      kind,
      title,
      body,
      format: String(input.format ?? 'markdown'),
      metadata: input.principle ? { principle: String(input.principle) } : {},
    })
    .select('*')
    .single()

  if (error) {
    return { result: `Could not record output: ${error.message}`, summary: 'output failed', isError: true }
  }

  ctx.onOutput(data as PCPOutput)

  return {
    result: `Delivered ${kind} output "${title}" to the user. Do not repeat its full text in your reply — reference it briefly instead.`,
    summary: `emitted ${kind}: ${title}`,
  }
}

function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0.5
  return Math.min(1, Math.max(0, n))
}
