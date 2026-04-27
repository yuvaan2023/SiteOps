import { createServerSupabaseClient } from '@/lib/supabase/server'
import { StatCard } from '@/components/ui/stat-card'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatCurrencyCompact, formatDate, getCurrentFY } from '@/lib/utils'
import Link from 'next/link'
import type { Invoice, Quote, Project } from '@/types'

function getDaysOverdueHelper(dueDate: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(dueDate).getTime()) / 86400000))
}

export default async function DashboardPage() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
  const orgId = member?.org_id
  if (!orgId) return <div className="p-8 text-slate-500">No organisation found. <Link href="/auth/signup" className="text-[#1e5f99]">Set up your account</Link></div>

  const fy = getCurrentFY()
  const today = new Date().toISOString().split('T')[0]

  // Fetch all data in parallel
  const [invoicesRes, quotesRes, expensesRes, projectsRes] = await Promise.all([
    supabase.from('invoices').select('*, client:clients(company)').eq('org_id', orgId),
    supabase.from('quotes').select('*, client:clients(company)').eq('org_id', orgId).order('created_at', { ascending: false }).limit(6),
    supabase.from('expenses').select('amount').eq('org_id', orgId).gte('date', fy.start),
    supabase.from('projects').select('*, client:clients(company)').eq('org_id', orgId).limit(6),
  ])

  const invoices: Invoice[] = invoicesRes.data || []
  const quotes: Quote[] = quotesRes.data || []
  const projects: Project[] = projectsRes.data || []
  const totalExpenses = (expensesRes.data || []).reduce((s: number, e: { amount: number }) => s + e.amount, 0)

  // KPI calculations
  const revenueYTD = invoices.filter(i => i.issue_date && i.issue_date >= fy.start).reduce((s, i) => s + i.subtotal, 0)
  const cashCollected = invoices.filter(i => i.status === 'Paid').reduce((s, i) => s + i.total, 0)
  const outstanding = invoices.filter(i => ['Sent', 'Draft'].includes(i.status)).reduce((s, i) => s + i.total, 0)
  const overdueInvoices = invoices.filter(i => i.status === 'Overdue' || (i.status === 'Sent' && i.due_date && i.due_date < today))
  const overdueValue = overdueInvoices.reduce((s, i) => s + i.total, 0)
  const netProfit = revenueYTD - totalExpenses
  const netMargin = revenueYTD > 0 ? (netProfit / revenueYTD * 100) : 0
  const openQuotes = quotes.filter(q => ['Draft', 'Sent', 'On Hold'].includes(q.status))
  const pipelineValue = openQuotes.reduce((s, q) => s + q.subtotal, 0)

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'var(--font-serif)' }}>Dashboard</h1>
          <p className="text-sm text-slate-500 font-mono mt-0.5">{fy.label} · {new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/quotes/new" className="bg-[#e07b2e] hover:bg-[#f5a053] text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors">+ New Quote</Link>
          <Link href="/dashboard/invoices/new" className="bg-[#1e5f99] hover:bg-[#2878c4] text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors">+ New Invoice</Link>
        </div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard label="Revenue YTD" value={formatCurrencyCompact(revenueYTD)} sub="Invoiced ex GST" accent="blue" />
        <StatCard label="Cash Collected" value={formatCurrencyCompact(cashCollected)} sub="Paid invoices" accent="green" valueColor="green" />
        <StatCard label="Outstanding" value={formatCurrencyCompact(outstanding)} sub="Awaiting payment" accent="orange" />
        <StatCard label="Net Profit" value={formatCurrencyCompact(netProfit)} sub={`${netMargin.toFixed(1)}% margin`} accent="yellow" valueColor={netProfit >= 0 ? 'green' : 'red'} />
        <StatCard label="Open Quotes" value={openQuotes.length} sub={`${formatCurrencyCompact(pipelineValue)} pipeline`} accent="navy" />
        <StatCard label="Overdue" value={overdueInvoices.length} sub={`${formatCurrencyCompact(overdueValue)} at risk`} accent="red" valueColor={overdueInvoices.length > 0 ? 'red' : 'default'} />
      </div>

      {/* Main grid */}
      <div className="grid lg:grid-cols-3 gap-6">

        {/* Overdue invoices */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="font-bold text-slate-800">🔴 Overdue Invoices</h2>
            <Link href="/dashboard/invoices?filter=Overdue" className="text-xs font-mono text-[#1e5f99] hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {overdueInvoices.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-400 font-mono">✅ No overdue invoices</div>
            ) : overdueInvoices.slice(0, 5).map(inv => (
              <Link key={inv.id} href={`/dashboard/invoices/${inv.id}`}
                className="flex items-center justify-between px-5 py-3 hover:bg-slate-50 transition-colors">
                <div>
                  <div className="text-sm font-bold font-mono text-red-600">{inv.number}</div>
                  <div className="text-xs text-slate-500">{(inv as Invoice & { client?: { company: string } }).client?.company}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold font-mono">{formatCurrency(inv.total, 0)}</div>
                  <div className="text-xs text-red-500 font-mono">
                    {inv.due_date ? `+${getDaysOverdueHelper(inv.due_date)}d` : '—'}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Recent quotes */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="font-bold text-slate-800">📋 Recent Quotes</h2>
            <Link href="/dashboard/quotes/new" className="text-xs font-mono text-[#e07b2e] hover:underline">+ New</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {quotes.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-400 font-mono">No quotes yet</div>
            ) : quotes.slice(0, 5).map(q => (
              <Link key={q.id} href={`/dashboard/quotes/${q.id}`}
                className="flex items-center justify-between px-5 py-3 hover:bg-slate-50 transition-colors">
                <div>
                  <div className="text-sm font-bold font-mono">{q.number}</div>
                  <div className="text-xs text-slate-500 truncate max-w-[140px]">{(q as Quote & { client?: { company: string } }).client?.company || q.subject}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold font-mono">{formatCurrency(q.subtotal, 0)}</div>
                  <Badge label={q.status} />
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Projects */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="font-bold text-slate-800">🏗️ Projects</h2>
            <Link href="/dashboard/projects" className="text-xs font-mono text-[#1e5f99] hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {projects.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-400 font-mono">No projects yet</div>
            ) : projects.slice(0, 5).map(p => (
              <Link key={p.id} href={`/dashboard/projects/${p.id}`}
                className="flex items-center justify-between px-5 py-3 hover:bg-slate-50 transition-colors">
                <div>
                  <div className="text-sm font-bold truncate max-w-[160px]">{p.name}</div>
                  <div className="text-xs text-slate-500">{(p as Project & { client?: { company: string } }).client?.company || '—'}</div>
                </div>
                <div className="text-right">
                  <Badge label={p.status} />
                  <div className="text-xs text-slate-500 font-mono mt-0.5">{p.contract_value ? formatCurrencyCompact(p.contract_value) : '—'}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Quick actions */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
        <h2 className="font-bold text-slate-800 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {[
            { href: '/dashboard/quotes/new', icon: '📋', label: 'New Quote', color: 'bg-[#fef3e8] text-[#e07b2e]' },
            { href: '/dashboard/invoices/new', icon: '🧾', label: 'New Invoice', color: 'bg-[#e8f0fb] text-[#1e5f99]' },
            { href: '/dashboard/expenses/new', icon: '💸', label: 'Log Expense', color: 'bg-red-50 text-red-600' },
            { href: '/dashboard/clients/new', icon: '👥', label: 'Add Client', color: 'bg-slate-100 text-slate-600' },
            { href: '/dashboard/timesheets/new', icon: '⏱️', label: 'Log Hours', color: 'bg-emerald-50 text-emerald-600' },
            { href: '/dashboard/purchase-orders/new', icon: '📦', label: 'New PO', color: 'bg-indigo-50 text-indigo-600' },
          ].map(a => (
            <Link key={a.href} href={a.href}
              className={`${a.color} rounded-xl p-4 text-center hover:opacity-80 transition-opacity`}>
              <div className="text-2xl mb-1">{a.icon}</div>
              <div className="text-xs font-bold">{a.label}</div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
