# Personal Cognitive Partner (PCP)

An implementation of the Intelligence Amplification Loop inside SiteOps. The
partner is not a chat assistant bolted onto the dashboard — it runs an explicit
perceive → plan → act loop, grounded in the organisation's live business records,
and writes what it learns back into two persistent stores so its usefulness
compounds across sessions.

## Diagram → code

| Architecture box | Implementation |
| --- | --- |
| **Core Operating Principles** (Truth-seeking, High Agency & Clarity, Intellectual Courage, Provenance) | `src/lib/pcp/principles.ts` — structured data, rendered into the system prompt and displayed in the workspace rail. Outputs can cite which principle drove them. |
| **Reasoning Inputs** (user prompts, context) | The composer in `partner-workspace.tsx` → `POST /api/pcp/run`, joined with session history from `pcp_messages`. |
| **Dynamic Workspace** (live session context, temporary perspectives) | `pcp_sessions` (goal, `active_lenses`, scratch) + `src/lib/pcp/lenses.ts`. Six lenses including Devil's Advocate. Session-scoped: they shape reasoning and never write to memory. |
| **Cognitive Partner Engine** | `src/lib/pcp/engine.ts` — `runCognitiveLoop()`. |
| ↳ **Perception** | Structured-output call producing observations, gaps and relevant knowledge. Persisted to `pcp_cycles.perception`. |
| ↳ **Planning & Reasoning** | Same call: goal, ordered steps with rationale, and risks. Persisted to `pcp_cycles.plan`. |
| ↳ **Action (Execution & Outputs)** | Streaming tool-use loop over `src/lib/pcp/tools.ts`. Persisted to `pcp_cycles.action`. |
| ↳ **Autonomous loop, goal-oriented** | Cycles repeat (cap 3, configurable to 5). Each new cycle re-perceives and stops when it reports `goal_satisfied` or produces no tool calls. |
| **Living User Model** (context, history, patterns, goals) | `pcp_user_model` + the `update_user_model` tool. Facts are keyed on `(org, kind, key)`, so re-observation reinforces confidence rather than duplicating. Correctable and deletable at `/dashboard/partner/memory`. |
| **Persistent Knowledge Base** (primary sources, tracked provenance) | `pcp_knowledge` + `search_knowledge` / `save_knowledge`. Provenance is enforced, not requested: `save_knowledge` refuses any write without a `verification` field. |
| **Create & Transform Content** | `emit_output` with `kind: "content"`. |
| **Deploy Plans & Experiments** | `emit_output` with `kind: "plan"`. |
| **Proactively Reframe & Suggest** | `emit_output` with `kind: "suggestion"`. |
| **Trigger Metacognitive Feedback** | `emit_output` with `kind: "metacognition"` — constrained to observations the partner can evidence. |
| **Compounding Feedback Loop** | `pcp_feedback` ← `OutputCard` ratings → `loadRecentFeedback()` folds them into the next turn's system prompt. Tool writes to the user model and KB close the same loop on the data side. |

## Request lifecycle

```
POST /api/pcp/run  (SSE)
  └─ assembleContext()          user model + KB retrieval + live business snapshot + feedback
     └─ for each cycle (≤3):
        ├─ assess()             one structured call → { perception, plan, goal_satisfied }
        │                       → emits: cycle_start, phase, perception, plan
        └─ act()                streaming tool-use rounds (≤8)
                                → emits: phase, text, tool, tool_result, output
     └─ persist turn to pcp_messages → emits: done
```

Events stream to the client as SSE and drive the loop visualiser, so the
reasoning is inspectable rather than hidden behind a spinner.

## Engine tools

| Tool | Purpose |
| --- | --- |
| `search_knowledge` | Retrieve KB entries with their provenance. |
| `save_knowledge` | Write a durable entry. **Refuses without provenance.** |
| `update_user_model` | Record a durable fact about the user or business. |
| `query_business_data` | Read-only access to an allowlist of eight SiteOps tables, always org-scoped. |
| `emit_output` | Deliver one of the four output classes. |

## Model configuration

`claude-opus-5` with adaptive thinking throughout. Perception/planning runs at
`effort: medium` with a JSON schema constraining the assessment shape; action
runs at `effort: high` and streams. Refusals and `pause_turn` are both handled
in the action loop.

## Security

- Every route resolves the caller and their org through `resolveCaller()`; route
  handlers are reachable by direct POST, so this is checked per request rather
  than inherited from the dashboard layout.
- All PCP tables carry RLS policies scoped to `get_user_org_id()`.
- `query_business_data` is allowlisted by table and always filtered by `org_id`;
  it cannot write.

## Setup

1. Run `supabase/migrations/002_pcp_schema.sql` in the Supabase SQL editor
   (after `001_initial_schema.sql` — it depends on `get_user_org_id()` and
   `update_updated_at()`).
2. Set `ANTHROPIC_API_KEY` in `.env.local`.
3. Visit `/dashboard/partner`.

## Notes and limits

- KB retrieval is Postgres full-text plus an ILIKE fallback. It is keyword-based;
  swapping in pgvector embeddings would be the natural next step and only touches
  `searchKnowledge()`.
- The cycle cap is deliberately low (3). Long-horizon autonomous runs would want
  the task-budget parameter and a durable job runner rather than a request-scoped
  SSE stream.
- Completed cycles render after the transcript rather than interleaved with it,
  because cycle rows and message rows are written at different points in the turn.
