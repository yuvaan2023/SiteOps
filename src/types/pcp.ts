// ═══════════════════════════════════════════════════════════
// Personal Cognitive Partner — types
// ═══════════════════════════════════════════════════════════

export type PCPSessionStatus = 'open' | 'closed'
export type PCPMessageRole = 'user' | 'partner'
export type PCPCycleStatus = 'running' | 'complete' | 'error'
export type PCPCyclePhase = 'perception' | 'planning' | 'action'

/** The four output classes in the architecture. */
export type PCPOutputKind = 'content' | 'plan' | 'suggestion' | 'metacognition'
export type PCPOutputStatus = 'proposed' | 'accepted' | 'dismissed' | 'deployed'

export type PCPFactKind = 'context' | 'history' | 'pattern' | 'goal' | 'preference'
export type PCPFactSource = 'inferred' | 'stated' | 'observed'

export type PCPSourceType = 'note' | 'document' | 'url' | 'business_data' | 'conversation'
export type PCPFeedbackRating = 'useful' | 'not_useful' | 'wrong' | 'reframed_me'

export interface PCPSession {
  id: string
  org_id: string
  user_id: string
  title: string
  goal?: string | null
  status: PCPSessionStatus
  active_lenses: string[]
  scratch?: string | null
  created_at: string
  updated_at: string
}

export interface PCPMessage {
  id: string
  org_id: string
  session_id: string
  cycle_id?: string | null
  role: PCPMessageRole
  content: string
  created_at: string
}

export interface PCPPerception {
  observations: string[]
  gaps: string[]
  relevant_knowledge: string[]
}

export interface PCPPlanStep {
  step: string
  why: string
}

export interface PCPPlan {
  goal: string
  steps: PCPPlanStep[]
  risks: string[]
}

export interface PCPActionRecord {
  tools_called: { name: string; input: unknown }[]
  outputs: string[]
  summary?: string
}

export interface PCPCycle {
  id: string
  org_id: string
  session_id: string
  iteration: number
  goal?: string | null
  perception: Partial<PCPPerception>
  plan: Partial<PCPPlan>
  action: Partial<PCPActionRecord>
  status: PCPCycleStatus
  stop_reason?: string | null
  input_tokens: number
  output_tokens: number
  created_at: string
  completed_at?: string | null
}

export interface PCPFact {
  id: string
  org_id: string
  user_id?: string | null
  kind: PCPFactKind
  key: string
  value: string
  confidence: number
  evidence?: string | null
  source: PCPFactSource
  session_id?: string | null
  times_observed: number
  last_seen_at: string
  created_at: string
}

export interface PCPProvenance {
  origin?: string
  captured_at?: string
  captured_by?: string
  verification?: string
  [k: string]: unknown
}

export interface PCPKnowledge {
  id: string
  org_id: string
  title: string
  content: string
  summary?: string | null
  source_type: PCPSourceType
  source_ref?: string | null
  provenance: PCPProvenance
  tags: string[]
  is_primary_source: boolean
  confidence: number
  session_id?: string | null
  created_at: string
  updated_at: string
}

export interface PCPOutput {
  id: string
  org_id: string
  session_id: string
  cycle_id?: string | null
  kind: PCPOutputKind
  title: string
  body: string
  format: 'markdown' | 'code' | 'json' | 'table'
  metadata: Record<string, unknown>
  status: PCPOutputStatus
  created_at: string
}

export interface PCPFeedback {
  id: string
  org_id: string
  output_id: string
  session_id?: string | null
  rating: PCPFeedbackRating
  note?: string | null
  created_at: string
}

// ── Streamed loop events (server → client over SSE) ────────────
export type PCPEvent =
  | { type: 'cycle_start'; cycleId: string; iteration: number }
  | { type: 'phase'; phase: PCPCyclePhase; iteration: number }
  | { type: 'perception'; data: PCPPerception; iteration: number }
  | { type: 'plan'; data: PCPPlan; iteration: number }
  | { type: 'tool'; name: string; input: unknown; iteration: number }
  | { type: 'tool_result'; name: string; summary: string; iteration: number }
  | { type: 'output'; output: PCPOutput }
  | { type: 'text'; delta: string }
  | { type: 'cycle_end'; cycleId: string; iteration: number; stopReason: string }
  | { type: 'done'; cycles: number; message: string }
  | { type: 'error'; message: string }
