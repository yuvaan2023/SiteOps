-- ═══════════════════════════════════════════════════════════
-- Personal Cognitive Partner (PCP) — Intelligence Amplification Loop
-- Run this in Supabase SQL Editor AFTER 001_initial_schema.sql
-- ═══════════════════════════════════════════════════════════

-- ── DYNAMIC WORKSPACE ─────────────────────────────────────────
-- Live session context: the goal being pursued, temporary perspectives
-- ("lenses" such as Devil's Advocate) and a scratch area. Ephemeral by
-- intent — cleared or archived when the session closes.
create table pcp_sessions (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organisations(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null default 'New session',
  goal text,
  status text not null default 'open',    -- open|closed
  active_lenses text[] not null default '{}',
  scratch text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ── REASONING INPUTS + ENGINE REPLIES ─────────────────────────
create table pcp_messages (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organisations(id) on delete cascade not null,
  session_id uuid references pcp_sessions(id) on delete cascade not null,
  cycle_id uuid,
  role text not null,                     -- user|partner
  content text not null,
  created_at timestamptz default now()
);

-- ── AUTONOMOUS COGNITIVE LOOP ─────────────────────────────────
-- One row per pass of Perception → Planning & Reasoning → Action.
-- `iteration` counts passes within a single user turn; the engine may
-- loop several times before the goal is satisfied.
create table pcp_cycles (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organisations(id) on delete cascade not null,
  session_id uuid references pcp_sessions(id) on delete cascade not null,
  iteration int not null default 0,
  goal text,
  perception jsonb not null default '{}'::jsonb,   -- what the engine noticed
  plan jsonb not null default '{}'::jsonb,         -- steps + rationale
  action jsonb not null default '{}'::jsonb,       -- tools called, outputs emitted
  status text not null default 'running',          -- running|complete|error
  stop_reason text,
  input_tokens int default 0,
  output_tokens int default 0,
  created_at timestamptz default now(),
  completed_at timestamptz
);

-- ── LIVING USER MODEL ─────────────────────────────────────────
-- Context, history, patterns and goals the partner has learned. Facts
-- are addressed by (org, kind, key) so re-observing one updates rather
-- than duplicates it.
create table pcp_user_model (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organisations(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade,
  kind text not null,                     -- context|history|pattern|goal|preference
  key text not null,
  value text not null,
  confidence numeric not null default 0.6,          -- 0..1
  evidence text,                                    -- why the partner believes this
  source text not null default 'inferred',          -- inferred|stated|observed
  session_id uuid references pcp_sessions(id) on delete set null,
  times_observed int not null default 1,
  last_seen_at timestamptz default now(),
  created_at timestamptz default now(),
  unique(org_id, kind, key)
);

-- ── PERSISTENT KNOWLEDGE BASE ─────────────────────────────────
-- Primary sources with tracked provenance. `provenance` records where a
-- claim came from and how it was verified; nothing enters the KB without it.
create table pcp_knowledge (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organisations(id) on delete cascade not null,
  title text not null,
  content text not null,
  summary text,
  source_type text not null default 'note',   -- note|document|url|business_data|conversation
  source_ref text,                            -- URL, file name, table name, etc.
  provenance jsonb not null default '{}'::jsonb,
  tags text[] not null default '{}',
  is_primary_source boolean not null default false,
  confidence numeric not null default 0.7,
  session_id uuid references pcp_sessions(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index pcp_knowledge_search_idx
  on pcp_knowledge using gin (to_tsvector('english', title || ' ' || content));
create index pcp_knowledge_tags_idx on pcp_knowledge using gin (tags);

-- ── OUTPUTS ───────────────────────────────────────────────────
-- The four output classes from the architecture:
--   content       — Create & Transform Content (prose, code, data)
--   plan          — Deploy Plans & Experiments (goals, projects)
--   suggestion    — Proactively Reframe & Suggest (next steps, alternatives)
--   metacognition — Trigger Metacognitive Feedback (biases, stuck points)
create table pcp_outputs (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organisations(id) on delete cascade not null,
  session_id uuid references pcp_sessions(id) on delete cascade not null,
  cycle_id uuid references pcp_cycles(id) on delete set null,
  kind text not null,
  title text not null,
  body text not null,
  format text not null default 'markdown',   -- markdown|code|json|table
  metadata jsonb not null default '{}'::jsonb,
  status text not null default 'proposed',   -- proposed|accepted|dismissed|deployed
  created_at timestamptz default now()
);

-- ── COMPOUNDING FEEDBACK LOOP ─────────────────────────────────
-- Ratings on outputs feed back into the engine's context on later turns,
-- so the partner's behaviour compounds rather than resetting each session.
create table pcp_feedback (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organisations(id) on delete cascade not null,
  output_id uuid references pcp_outputs(id) on delete cascade not null,
  session_id uuid references pcp_sessions(id) on delete set null,
  rating text not null,                   -- useful|not_useful|wrong|reframed_me
  note text,
  created_at timestamptz default now()
);

-- ═══════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY — every table scoped to the caller's org
-- ═══════════════════════════════════════════════════════════
alter table pcp_sessions   enable row level security;
alter table pcp_messages   enable row level security;
alter table pcp_cycles     enable row level security;
alter table pcp_user_model enable row level security;
alter table pcp_knowledge  enable row level security;
alter table pcp_outputs    enable row level security;
alter table pcp_feedback   enable row level security;

create policy "pcp_sessions_all"   on pcp_sessions   for all using (org_id = get_user_org_id());
create policy "pcp_messages_all"   on pcp_messages   for all using (org_id = get_user_org_id());
create policy "pcp_cycles_all"     on pcp_cycles     for all using (org_id = get_user_org_id());
create policy "pcp_user_model_all" on pcp_user_model for all using (org_id = get_user_org_id());
create policy "pcp_knowledge_all"  on pcp_knowledge  for all using (org_id = get_user_org_id());
create policy "pcp_outputs_all"    on pcp_outputs    for all using (org_id = get_user_org_id());
create policy "pcp_feedback_all"   on pcp_feedback   for all using (org_id = get_user_org_id());

-- ── TRIGGERS ──────────────────────────────────────────────────
create trigger pcp_sessions_updated_at before update on pcp_sessions
  for each row execute function update_updated_at();
create trigger pcp_knowledge_updated_at before update on pcp_knowledge
  for each row execute function update_updated_at();

-- ── INDEXES ───────────────────────────────────────────────────
create index pcp_messages_session_idx   on pcp_messages(session_id, created_at);
create index pcp_cycles_session_idx     on pcp_cycles(session_id, iteration);
create index pcp_outputs_session_idx    on pcp_outputs(session_id, created_at desc);
create index pcp_user_model_org_idx     on pcp_user_model(org_id, kind, last_seen_at desc);
