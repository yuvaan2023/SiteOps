import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, parseISO, isValid } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// ── Currency formatting ────────────────────────────────────────
export function formatCurrency(value: number, decimals = 0): string {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

export function formatCurrencyCompact(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`
  if (Math.abs(value) >= 1_000) return `$${(value / 1_000).toFixed(0)}k`
  return formatCurrency(value)
}

// ── Date formatting ────────────────────────────────────────────
export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—'
  try {
    const d = parseISO(dateStr)
    return isValid(d) ? format(d, 'dd MMM yyyy') : '—'
  } catch { return '—' }
}

export function formatDateShort(dateStr?: string | null): string {
  if (!dateStr) return '—'
  try {
    const d = parseISO(dateStr)
    return isValid(d) ? format(d, 'dd/MM/yy') : '—'
  } catch { return '—' }
}

export function todayISO(): string {
  return new Date().toISOString().split('T')[0]
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr)
  d.setDate(d.getDate() + days)
  return d.toISOString().split('T')[0]
}

export function daysBetween(date1: string, date2: string): number {
  return Math.round((new Date(date1).getTime() - new Date(date2).getTime()) / 86_400_000)
}

// ── Financial calculations ─────────────────────────────────────
export function calcGST(amount: number, gstRate = 0.10) {
  const gst = amount * gstRate
  return { subtotal: amount, gstAmount: gst, total: amount + gst }
}

export function calcLineItems(items: { quantity: number; unit_rate: number }[], gstRate = 0.10) {
  const subtotal = items.reduce((s, i) => s + i.quantity * i.unit_rate, 0)
  return calcGST(subtotal, gstRate)
}

// ── Number generation ──────────────────────────────────────────
export function padNumber(n: number, prefix: string, digits = 3): string {
  return `${prefix}-${String(n).padStart(digits, '0')}`
}

// ── Status colours ─────────────────────────────────────────────
export const STATUS_COLOURS: Record<string, string> = {
  // Quotes & Invoices
  Draft:     'bg-gray-100 text-gray-600',
  Sent:      'bg-blue-100 text-blue-700',
  Approved:  'bg-green-100 text-green-700',
  Paid:      'bg-green-100 text-green-700',
  Rejected:  'bg-red-100 text-red-700',
  Overdue:   'bg-red-100 text-red-700',
  Disputed:  'bg-orange-100 text-orange-700',
  'On Hold': 'bg-yellow-100 text-yellow-700',
  // Projects
  'Not Started': 'bg-gray-100 text-gray-600',
  'In Progress': 'bg-blue-100 text-blue-700',
  'At Risk':     'bg-orange-100 text-orange-700',
  Complete:      'bg-green-100 text-green-700',
  // POs
  Confirmed: 'bg-indigo-100 text-indigo-700',
  Received:  'bg-green-100 text-green-700',
  Invoiced:  'bg-purple-100 text-purple-700',
  Cancelled: 'bg-red-100 text-red-700',
  // CRM
  Hot:      'bg-red-100 text-red-700',
  Warm:     'bg-orange-100 text-orange-700',
  Cold:     'bg-blue-100 text-blue-700',
  New:      'bg-indigo-100 text-indigo-700',
  Inactive: 'bg-gray-100 text-gray-500',
  // Types
  Client:        'bg-slate-800 text-white',
  Subcontractor: 'bg-blue-100 text-blue-700',
  Supplier:      'bg-green-100 text-green-700',
  Consultant:    'bg-orange-100 text-orange-700',
}

export function getStatusColor(status: string): string {
  return STATUS_COLOURS[status] ?? 'bg-gray-100 text-gray-600'
}

// ── Australian financial year helpers ─────────────────────────
export function getCurrentFY(startMonth = 7): { start: string; end: string; label: string } {
  const now = new Date()
  const year = now.getMonth() + 1 >= startMonth ? now.getFullYear() : now.getFullYear() - 1
  return {
    start: `${year}-${String(startMonth).padStart(2, '0')}-01`,
    end: `${year + 1}-${String(startMonth - 1).padStart(2, '0')}-30`,
    label: `FY${String(year).slice(2)}/${String(year + 1).slice(2)}`,
  }
}

export function getFYMonths(startMonth = 7): string[] {
  const { start } = getCurrentFY(startMonth)
  const months: string[] = []
  const d = new Date(start)
  for (let i = 0; i < 12; i++) {
    months.push(d.toISOString().substring(0, 7))
    d.setMonth(d.getMonth() + 1)
  }
  return months
}

// ── Truncate text ──────────────────────────────────────────────
export function truncate(str: string, n: number): string {
  return str.length > n ? str.substring(0, n) + '...' : str
}
