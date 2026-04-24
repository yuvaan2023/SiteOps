-- ═══════════════════════════════════════════════════════════
-- SiteOps Database Schema
-- Run this in Supabase SQL Editor
-- ═══════════════════════════════════════════════════════════

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ── ORGANISATIONS ─────────────────────────────────────────────
create table organisations (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  abn text,
  acn text,
  phone text,
  email text,
  website text,
  address text,
  licence_number text,
  bank_name text,
  bank_bsb text,
  bank_account text,
  default_payment_terms text default '30 days from invoice',
  default_gst_rate numeric default 0.10,
  quote_validity_days int default 30,
  opening_balance numeric default 0,
  financial_year_start int default 7,
  logo_url text,
  subscription_tier text default 'trial',
  subscription_status text default 'active',
  lemon_squeezy_customer_id text,
  lemon_squeezy_subscription_id text,
  trial_ends_at timestamptz default (now() + interval '14 days'),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ── ORG MEMBERS ───────────────────────────────────────────────
create table org_members (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organisations(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  role text not null default 'member', -- owner | admin | member
  created_at timestamptz default now(),
  unique(org_id, user_id)
);

-- ── CLIENTS ───────────────────────────────────────────────────
create table clients (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organisations(id) on delete cascade not null,
  company text not null,
  contact_name text,
  role text,
  type text not null default 'Client', -- Client|Subcontractor|Supplier|Consultant|Other
  status text default 'Warm',           -- Hot|Warm|Cold|New|Inactive
  phone text,
  email text,
  abn text,
  payment_terms text default '30 days',
  address text,
  notes text,
  total_value numeric default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ── CONTACTS ──────────────────────────────────────────────────
create table contacts (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organisations(id) on delete cascade not null,
  client_id uuid references clients(id) on delete set null,
  first_name text not null,
  last_name text not null,
  role text,
  phone text,
  email text,
  last_contact_date date,
  follow_up_date date,
  notes text,
  created_at timestamptz default now()
);

-- ── PROJECTS ──────────────────────────────────────────────────
create table projects (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organisations(id) on delete cascade not null,
  client_id uuid references clients(id) on delete set null,
  name text not null,
  description text,
  project_manager text,
  status text default 'Not Started',
  start_date date,
  end_date date,
  contract_value numeric default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ── QUOTES ────────────────────────────────────────────────────
create table quotes (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organisations(id) on delete cascade not null,
  client_id uuid references clients(id) on delete set null,
  project_id uuid references projects(id) on delete set null,
  number text not null,
  type text default 'Quote',            -- Quote|Variation|Proposal
  subject text not null,
  contact_name text,
  date date,
  valid_until date,
  location text,
  gst_rate numeric default 0.10,
  subtotal numeric default 0,
  gst_amount numeric default 0,
  total numeric default 0,
  status text default 'Draft',          -- Draft|Sent|Approved|Rejected|On Hold
  inclusions text,
  exclusions text,
  notes text,
  payment_terms text default '30 days from invoice',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ── QUOTE ITEMS ───────────────────────────────────────────────
create table quote_items (
  id uuid primary key default uuid_generate_v4(),
  quote_id uuid references quotes(id) on delete cascade not null,
  org_id uuid references organisations(id) on delete cascade not null,
  description text not null,
  quantity numeric default 1,
  unit_rate numeric default 0,
  line_total numeric default 0,
  sort_order int default 0
);

-- ── INVOICES ──────────────────────────────────────────────────
create table invoices (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organisations(id) on delete cascade not null,
  client_id uuid references clients(id) on delete set null,
  project_id uuid references projects(id) on delete set null,
  quote_id uuid references quotes(id) on delete set null,
  number text not null,
  description text not null,
  contact_name text,
  issue_date date,
  due_date date,
  gst_rate numeric default 0.10,
  subtotal numeric default 0,
  gst_amount numeric default 0,
  total numeric default 0,
  status text default 'Draft',          -- Draft|Sent|Paid|Overdue|Disputed
  payment_terms text default '30 days from invoice',
  bank_name text,
  bank_bsb text,
  bank_account text,
  notes text,
  paid_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ── INVOICE ITEMS ─────────────────────────────────────────────
create table invoice_items (
  id uuid primary key default uuid_generate_v4(),
  invoice_id uuid references invoices(id) on delete cascade not null,
  org_id uuid references organisations(id) on delete cascade not null,
  description text not null,
  quantity numeric default 1,
  unit_rate numeric default 0,
  line_total numeric default 0,
  sort_order int default 0
);

-- ── EXPENSES ──────────────────────────────────────────────────
create table expenses (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organisations(id) on delete cascade not null,
  project_id uuid references projects(id) on delete set null,
  supplier_id uuid references clients(id) on delete set null,
  date date not null,
  description text not null,
  category text not null,              -- Labour|Materials|Plant & Equipment|Subcontractor|Overhead|Vehicle|Insurance|Software & Tools|Other
  amount numeric not null,
  gst_rate numeric default 0.10,
  gst_amount numeric default 0,
  total_inc_gst numeric default 0,
  receipt_ref text,
  notes text,
  created_at timestamptz default now()
);

-- ── TIMESHEETS ────────────────────────────────────────────────
create table timesheets (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organisations(id) on delete cascade not null,
  project_id uuid references projects(id) on delete set null,
  date date not null,
  worker_name text not null,
  trade text,
  standard_hours numeric default 0,
  overtime_hours numeric default 0,
  hourly_rate numeric default 0,
  ot_multiplier numeric default 1.5,
  total_cost numeric default 0,
  is_billable boolean default true,
  approved_by text,
  notes text,
  created_at timestamptz default now()
);

-- ── PURCHASE ORDERS ───────────────────────────────────────────
create table purchase_orders (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid references organisations(id) on delete cascade not null,
  supplier_id uuid references clients(id) on delete set null,
  project_id uuid references projects(id) on delete set null,
  number text not null,
  description text not null,
  order_date date,
  expected_delivery date,
  status text default 'Draft',         -- Draft|Sent|Confirmed|Received|Invoiced|Cancelled
  subtotal numeric default 0,
  gst_amount numeric default 0,
  total numeric default 0,
  delivery_notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ── PO ITEMS ──────────────────────────────────────────────────
create table po_items (
  id uuid primary key default uuid_generate_v4(),
  po_id uuid references purchase_orders(id) on delete cascade not null,
  org_id uuid references organisations(id) on delete cascade not null,
  description text not null,
  quantity numeric default 1,
  unit_cost numeric default 0,
  line_total numeric default 0,
  sort_order int default 0
);

-- ═══════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY
-- ═══════════════════════════════════════════════════════════

alter table organisations enable row level security;
alter table org_members enable row level security;
alter table clients enable row level security;
alter table contacts enable row level security;
alter table projects enable row level security;
alter table quotes enable row level security;
alter table quote_items enable row level security;
alter table invoices enable row level security;
alter table invoice_items enable row level security;
alter table expenses enable row level security;
alter table timesheets enable row level security;
alter table purchase_orders enable row level security;
alter table po_items enable row level security;

-- Helper function: get user's org_id
create or replace function get_user_org_id()
returns uuid language sql security definer as $$
  select org_id from org_members where user_id = auth.uid() limit 1;
$$;

-- Organisations: members can read their own org
create policy "org_select" on organisations for select
  using (id = get_user_org_id());
create policy "org_update" on organisations for update
  using (id = get_user_org_id());

-- Org members
create policy "members_select" on org_members for select
  using (org_id = get_user_org_id());
create policy "members_insert" on org_members for insert
  with check (org_id = get_user_org_id());

-- All data tables: scoped to org
create policy "clients_all" on clients for all using (org_id = get_user_org_id());
create policy "contacts_all" on contacts for all using (org_id = get_user_org_id());
create policy "projects_all" on projects for all using (org_id = get_user_org_id());
create policy "quotes_all" on quotes for all using (org_id = get_user_org_id());
create policy "quote_items_all" on quote_items for all using (org_id = get_user_org_id());
create policy "invoices_all" on invoices for all using (org_id = get_user_org_id());
create policy "invoice_items_all" on invoice_items for all using (org_id = get_user_org_id());
create policy "expenses_all" on expenses for all using (org_id = get_user_org_id());
create policy "timesheets_all" on timesheets for all using (org_id = get_user_org_id());
create policy "purchase_orders_all" on purchase_orders for all using (org_id = get_user_org_id());
create policy "po_items_all" on po_items for all using (org_id = get_user_org_id());

-- ═══════════════════════════════════════════════════════════
-- FUNCTIONS & TRIGGERS
-- ═══════════════════════════════════════════════════════════

-- Auto-update updated_at
create or replace function update_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger organisations_updated_at before update on organisations
  for each row execute function update_updated_at();
create trigger clients_updated_at before update on clients
  for each row execute function update_updated_at();
create trigger projects_updated_at before update on projects
  for each row execute function update_updated_at();
create trigger quotes_updated_at before update on quotes
  for each row execute function update_updated_at();
create trigger invoices_updated_at before update on invoices
  for each row execute function update_updated_at();
create trigger purchase_orders_updated_at before update on purchase_orders
  for each row execute function update_updated_at();

-- ── Sequence helpers for human-readable numbers ────────────────
create sequence if not exists quote_number_seq start 1;
create sequence if not exists invoice_number_seq start 1;
create sequence if not exists po_number_seq start 1;
