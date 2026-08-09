// ═══════════════════════════════════════════════════════════
// CONTEXT ASSEMBLY
// Feeds the engine from the two persistent stores in the architecture —
// the Living User Model and the Persistent Knowledge Base — plus a
// snapshot of the operating business the partner is reasoning about.
// ═══════════════════════════════════════════════════════════

import type { SupabaseClient } from '@supabase/supabase-js'
import { formatCurrency } from '@/lib/utils'
import type { PCPFact, PCPKnowledge, PCPSession } from '@/types/pcp'

export interface BusinessSnapshot {
  activeProjects: number
  atRiskProjects: string[]
  openQuoteValue: number
  unpaidInvoiceValue: number
  overdueInvoices: { number: string; total: number; due_date: string | null }[]
  expensesLast30: number
  topClients: { company: string; total_value: number }[]
}

export interface AssembledContext {
  session: PCPSession
  facts: PCPFact[]
  knowledge: PCPKnowledge[]
  business: BusinessSnapshot
  recentFeedback: { rating: string; note: string | null; title: string }[]
}

// ── Living User Model ─────────────────────────────────────────
export async function loadUserModel(
  supabase: SupabaseClient,
  orgId: string,
  limit = 60,
): Promise<PCPFact[]> {
  const { data } = await supabase
    .from('pcp_user_model')
    .select('*')
    .eq('org_id', orgId)
    .order('confidence', { ascending: false })
    .order('last_seen_at', { ascending: false })
    .limit(limit)

  return (data ?? []) as PCPFact[]
}

// ── Persistent Knowledge Base ─────────────────────────────────
/**
 * Keyword retrieval over the KB. Postgres full-text search when the query
 * yields usable terms, most-recent-first otherwise so a session always
 * starts with some grounding.
 */
export async function searchKnowledge(
  supabase: SupabaseClient,
  orgId: string,
  query: string,
  limit = 8,
): Promise<PCPKnowledge[]> {
  const terms = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 3)
    .slice(0, 8)

  if (terms.length === 0) {
    const { data } = await supabase
      .from('pcp_knowledge')
      .select('*')
      .eq('org_id', orgId)
      .order('created_at', { ascending: false })
      .limit(limit)
    return (data ?? []) as PCPKnowledge[]
  }

  const { data, error } = await supabase
    .from('pcp_knowledge')
    .select('*')
    .eq('org_id', orgId)
    .textSearch('title', terms.join(' | '), { type: 'websearch', config: 'english' })
    .limit(limit)

  if (!error && data && data.length > 0) return data as PCPKnowledge[]

  // Fall back to ILIKE across title/content when FTS finds nothing.
  const pattern = terms.map((t) => `title.ilike.%${t}%,content.ilike.%${t}%`).join(',')
  const { data: fallback } = await supabase
    .from('pcp_knowledge')
    .select('*')
    .eq('org_id', orgId)
    .or(pattern)
    .limit(limit)

  return (fallback ?? []) as PCPKnowledge[]
}

// ── Business snapshot ─────────────────────────────────────────
export async function loadBusinessSnapshot(
  supabase: SupabaseClient,
  orgId: string,
): Promise<BusinessSnapshot> {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86_400_000).toISOString().split('T')[0]

  const [projects, quotes, invoices, expenses, clients] = await Promise.all([
    supabase.from('projects').select('name, status').eq('org_id', orgId),
    supabase.from('quotes').select('total, status').eq('org_id', orgId),
    supabase.from('invoices').select('number, total, status, due_date').eq('org_id', orgId),
    supabase.from('expenses').select('total_inc_gst').eq('org_id', orgId).gte('date', thirtyDaysAgo),
    supabase
      .from('clients')
      .select('company, total_value')
      .eq('org_id', orgId)
      .order('total_value', { ascending: false })
      .limit(5),
  ])

  const projectRows = projects.data ?? []
  const quoteRows = quotes.data ?? []
  const invoiceRows = invoices.data ?? []

  return {
    activeProjects: projectRows.filter((p) => p.status === 'In Progress').length,
    atRiskProjects: projectRows
      .filter((p) => p.status === 'At Risk' || p.status === 'Overdue')
      .map((p) => p.name),
    openQuoteValue: quoteRows
      .filter((q) => q.status === 'Sent' || q.status === 'On Hold')
      .reduce((s, q) => s + Number(q.total ?? 0), 0),
    unpaidInvoiceValue: invoiceRows
      .filter((i) => i.status !== 'Paid' && i.status !== 'Draft')
      .reduce((s, i) => s + Number(i.total ?? 0), 0),
    overdueInvoices: invoiceRows
      .filter((i) => i.status === 'Overdue')
      .map((i) => ({ number: i.number, total: Number(i.total ?? 0), due_date: i.due_date })),
    expensesLast30: (expenses.data ?? []).reduce((s, e) => s + Number(e.total_inc_gst ?? 0), 0),
    topClients: (clients.data ?? []).map((c) => ({
      company: c.company,
      total_value: Number(c.total_value ?? 0),
    })),
  }
}

// ── Compounding feedback loop ─────────────────────────────────
/** Recent ratings on past outputs, so the partner's behaviour compounds. */
export async function loadRecentFeedback(
  supabase: SupabaseClient,
  orgId: string,
  limit = 10,
): Promise<{ rating: string; note: string | null; title: string }[]> {
  const { data } = await supabase
    .from('pcp_feedback')
    .select('rating, note, pcp_outputs(title)')
    .eq('org_id', orgId)
    .order('created_at', { ascending: false })
    .limit(limit)

  type Row = { rating: string; note: string | null; pcp_outputs: { title: string } | null }
  return ((data ?? []) as unknown as Row[]).map((r) => ({
    rating: r.rating,
    note: r.note,
    title: r.pcp_outputs?.title ?? 'unknown output',
  }))
}

export async function assembleContext(
  supabase: SupabaseClient,
  orgId: string,
  session: PCPSession,
  query: string,
): Promise<AssembledContext> {
  const [facts, knowledge, business, recentFeedback] = await Promise.all([
    loadUserModel(supabase, orgId),
    searchKnowledge(supabase, orgId, `${session.goal ?? ''} ${query}`),
    loadBusinessSnapshot(supabase, orgId),
    loadRecentFeedback(supabase, orgId),
  ])

  return { session, facts, knowledge, business, recentFeedback }
}

// ── Prompt rendering ──────────────────────────────────────────
export function renderUserModel(facts: PCPFact[]): string {
  if (facts.length === 0) {
    return 'The user model is empty — this is a new relationship. Build it as you learn.'
  }

  const byKind = facts.reduce<Record<string, PCPFact[]>>((acc, f) => {
    ;(acc[f.kind] ??= []).push(f)
    return acc
  }, {})

  return Object.entries(byKind)
    .map(([kind, items]) => {
      const lines = items
        .map(
          (f) =>
            `  - ${f.key}: ${f.value} (confidence ${f.confidence.toFixed(2)}, ${f.source}, seen ${f.times_observed}×)`,
        )
        .join('\n')
      return `${kind.toUpperCase()}\n${lines}`
    })
    .join('\n')
}

export function renderKnowledge(entries: PCPKnowledge[]): string {
  if (entries.length === 0) return 'No knowledge base entries matched this query.'

  return entries
    .map((e) => {
      const origin = e.provenance?.origin ?? e.source_ref ?? e.source_type
      const flag = e.is_primary_source ? 'PRIMARY SOURCE' : 'derived'
      return `- [${e.id.slice(0, 8)}] **${e.title}** (${flag}; origin: ${origin}; confidence ${e.confidence.toFixed(2)})\n  ${e.summary ?? e.content.slice(0, 400)}`
    })
    .join('\n')
}

export function renderBusiness(b: BusinessSnapshot): string {
  const lines = [
    `- Active projects: ${b.activeProjects}`,
    `- Projects at risk / overdue: ${b.atRiskProjects.length > 0 ? b.atRiskProjects.join(', ') : 'none'}`,
    `- Open quote value (sent or on hold): ${formatCurrency(b.openQuoteValue)}`,
    `- Unpaid invoice value: ${formatCurrency(b.unpaidInvoiceValue)}`,
    `- Overdue invoices: ${
      b.overdueInvoices.length > 0
        ? b.overdueInvoices
            .map((i) => `${i.number} ${formatCurrency(i.total)} (due ${i.due_date ?? 'unknown'})`)
            .join('; ')
        : 'none'
    }`,
    `- Expenses last 30 days: ${formatCurrency(b.expensesLast30)}`,
    `- Top clients by value: ${
      b.topClients.length > 0
        ? b.topClients.map((c) => `${c.company} ${formatCurrency(c.total_value)}`).join('; ')
        : 'none recorded'
    }`,
  ]
  return lines.join('\n')
}

export function renderFeedback(
  feedback: { rating: string; note: string | null; title: string }[],
): string {
  if (feedback.length === 0) return 'No feedback recorded yet.'
  return feedback
    .map((f) => `- "${f.title}" → ${f.rating}${f.note ? ` — ${f.note}` : ''}`)
    .join('\n')
}
