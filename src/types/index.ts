export type SubscriptionTier = 'trial' | 'starter' | 'pro' | 'agency'
export type QuoteStatus = 'Draft' | 'Sent' | 'Approved' | 'Rejected' | 'On Hold'
export type InvoiceStatus = 'Draft' | 'Sent' | 'Paid' | 'Overdue' | 'Disputed'
export type POStatus = 'Draft' | 'Sent' | 'Confirmed' | 'Received' | 'Invoiced' | 'Cancelled'
export type ProjectStatus = 'Not Started' | 'In Progress' | 'At Risk' | 'Complete' | 'On Hold' | 'Overdue'
export type ClientType = 'Client' | 'Subcontractor' | 'Supplier' | 'Consultant' | 'Other'
export type ClientStatus = 'Hot' | 'Warm' | 'Cold' | 'New' | 'Inactive'
export type ExpenseCategory = 'Labour' | 'Materials' | 'Plant & Equipment' | 'Subcontractor' | 'Overhead' | 'Vehicle' | 'Insurance' | 'Software & Tools' | 'Other'
export type OrgRole = 'owner' | 'admin' | 'member'

export interface Organisation {
  id: string
  name: string
  abn?: string
  acn?: string
  phone?: string
  email?: string
  website?: string
  address?: string
  licence_number?: string
  bank_name?: string
  bank_bsb?: string
  bank_account?: string
  default_payment_terms: string
  default_gst_rate: number
  quote_validity_days: number
  opening_balance: number
  financial_year_start: number
  logo_url?: string
  subscription_tier: SubscriptionTier
  subscription_status: string
  lemon_squeezy_customer_id?: string
  lemon_squeezy_subscription_id?: string
  trial_ends_at: string
  created_at: string
  updated_at: string
}

export interface OrgMember {
  id: string
  org_id: string
  user_id: string
  role: OrgRole
  created_at: string
}

export interface Client {
  id: string
  org_id: string
  company: string
  contact_name?: string
  role?: string
  type: ClientType
  status: ClientStatus
  phone?: string
  email?: string
  abn?: string
  payment_terms?: string
  address?: string
  notes?: string
  total_value: number
  created_at: string
  updated_at: string
}

export interface Contact {
  id: string
  org_id: string
  client_id?: string
  first_name: string
  last_name: string
  role?: string
  phone?: string
  email?: string
  last_contact_date?: string
  follow_up_date?: string
  notes?: string
  created_at: string
  client?: Client
}

export interface Project {
  id: string
  org_id: string
  client_id?: string
  name: string
  description?: string
  project_manager?: string
  status: ProjectStatus
  start_date?: string
  end_date?: string
  contract_value: number
  created_at: string
  updated_at: string
  client?: Client
}

export interface QuoteItem {
  id: string
  quote_id: string
  org_id: string
  description: string
  quantity: number
  unit_rate: number
  line_total: number
  sort_order: number
}

export interface Quote {
  id: string
  org_id: string
  client_id?: string
  project_id?: string
  number: string
  type: 'Quote' | 'Variation' | 'Proposal'
  subject: string
  contact_name?: string
  date?: string
  valid_until?: string
  location?: string
  gst_rate: number
  subtotal: number
  gst_amount: number
  total: number
  status: QuoteStatus
  inclusions?: string
  exclusions?: string
  notes?: string
  payment_terms: string
  created_at: string
  updated_at: string
  client?: Client
  project?: Project
  items?: QuoteItem[]
}

export interface InvoiceItem {
  id: string
  invoice_id: string
  org_id: string
  description: string
  quantity: number
  unit_rate: number
  line_total: number
  sort_order: number
}

export interface Invoice {
  id: string
  org_id: string
  client_id?: string
  project_id?: string
  quote_id?: string
  number: string
  description: string
  contact_name?: string
  issue_date?: string
  due_date?: string
  gst_rate: number
  subtotal: number
  gst_amount: number
  total: number
  status: InvoiceStatus
  payment_terms: string
  bank_name?: string
  bank_bsb?: string
  bank_account?: string
  notes?: string
  paid_at?: string
  created_at: string
  updated_at: string
  client?: Client
  project?: Project
  items?: InvoiceItem[]
}

export interface Expense {
  id: string
  org_id: string
  project_id?: string
  supplier_id?: string
  date: string
  description: string
  category: ExpenseCategory
  amount: number
  gst_rate: number
  gst_amount: number
  total_inc_gst: number
  receipt_ref?: string
  notes?: string
  created_at: string
  project?: Project
  supplier?: Client
}

export interface Timesheet {
  id: string
  org_id: string
  project_id?: string
  date: string
  worker_name: string
  trade?: string
  standard_hours: number
  overtime_hours: number
  hourly_rate: number
  ot_multiplier: number
  total_cost: number
  is_billable: boolean
  approved_by?: string
  notes?: string
  created_at: string
  project?: Project
}

export interface POItem {
  id: string
  po_id: string
  org_id: string
  description: string
  quantity: number
  unit_cost: number
  line_total: number
  sort_order: number
}

export interface PurchaseOrder {
  id: string
  org_id: string
  supplier_id?: string
  project_id?: string
  number: string
  description: string
  order_date?: string
  expected_delivery?: string
  status: POStatus
  subtotal: number
  gst_amount: number
  total: number
  delivery_notes?: string
  created_at: string
  updated_at: string
  supplier?: Client
  project?: Project
  items?: POItem[]
}

// Dashboard summary types
export interface DashboardStats {
  revenueYTD: number
  cashCollected: number
  outstanding: number
  overdueCount: number
  overdueValue: number
  netProfit: number
  netMargin: number
  openQuotes: number
  pipelineValue: number
}

export interface PLMonthData {
  month: string
  revenue: number
  directCosts: number
  overheads: number
  grossProfit: number
  netProfit: number
  gpMargin: number
  npMargin: number
}

export interface BASData {
  period: string
  g1_totalSales: number
  g2_exportSales: number
  g3_otherGSTFree: number
  g4_inputTaxedSales: number
  g5_g1MinusG2G3G4: number
  g6_gstOnSales: number
  g7_adjustments: number
  g8_totalGSTCredits: number
  g9_gstOnPurchases: number
  g10_acquisitions: number
  g11_totalAcquisitions: number
  netGST: number
}
