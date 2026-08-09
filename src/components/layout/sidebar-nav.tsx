'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import type { Organisation } from '@/types'

const NAV = [
  { section: 'Main', items: [{ href: '/dashboard', icon: '📊', label: 'Dashboard' }] },
  { section: 'Cognitive Partner', items: [
    { href: '/dashboard/partner', icon: '🧠', label: 'Partner' },
    { href: '/dashboard/partner/memory', icon: '🗂️', label: 'Memory' },
  ]},
  { section: 'CRM', items: [
    { href: '/dashboard/clients', icon: '👥', label: 'Clients' },
    { href: '/dashboard/contacts', icon: '📇', label: 'Contacts' },
  ]},
  { section: 'Quoting', items: [
    { href: '/dashboard/quotes', icon: '📋', label: 'Quotes' },
    { href: '/dashboard/variations', icon: '🔄', label: 'Variations' },
  ]},
  { section: 'Finance', items: [
    { href: '/dashboard/invoices', icon: '🧾', label: 'Invoices' },
    { href: '/dashboard/expenses', icon: '💸', label: 'Expenses' },
    { href: '/dashboard/cashflow', icon: '💰', label: 'Cash Flow' },
    { href: '/dashboard/pl', icon: '📈', label: 'P&L Report' },
    { href: '/dashboard/bas', icon: '🏦', label: 'BAS Report' },
  ]},
  { section: 'Operations', items: [
    { href: '/dashboard/projects', icon: '🏗️', label: 'Projects' },
    { href: '/dashboard/timesheets', icon: '⏱️', label: 'Timesheets' },
    { href: '/dashboard/purchase-orders', icon: '📦', label: 'Purchase Orders' },
    { href: '/dashboard/job-costing', icon: '🔬', label: 'Job Costing' },
  ]},
  { section: 'System', items: [
    { href: '/dashboard/settings', icon: '⚙️', label: 'Settings' },
  ]},
]

interface Props { org: Organisation | null }

/** All nav hrefs, longest first — so a nested route highlights only itself. */
const ALL_HREFS = NAV.flatMap(({ items }) => items.map((i) => i.href)).sort(
  (a, b) => b.length - a.length,
)

export function SidebarNav({ org }: Props) {
  const pathname = usePathname()
  const activeHref = ALL_HREFS.find(
    (href) => pathname === href || (href !== '/dashboard' && pathname.startsWith(`${href}/`)),
  )

  return (
    <aside className="w-60 bg-[#0d1b2a] flex flex-col fixed left-0 top-0 h-full z-40">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-white/10">
        <div style={{ fontFamily: 'var(--font-serif)' }} className="text-white text-xl leading-none">SiteOps</div>
        <div className="text-slate-500 text-[10px] font-mono mt-1 truncate">{org?.name || 'Loading...'}</div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 scrollbar-hide">
        {NAV.map(({ section, items }) => (
          <div key={section} className="mb-1">
            <div className="px-5 py-2 text-[9px] font-mono font-bold text-slate-600 uppercase tracking-[0.15em]">{section}</div>
            {items.map(({ href, icon, label }) => {
              const active = href === activeHref
              return (
                <Link key={href} href={href}
                  className={cn(
                    'flex items-center gap-2.5 px-5 py-2.5 text-sm font-semibold transition-all border-l-2',
                    active
                      ? 'text-white bg-[#1e5f99]/30 border-l-[#e07b2e]'
                      : 'text-slate-400 hover:text-white hover:bg-white/5 border-l-transparent'
                  )}>
                  <span className="text-base w-5 text-center">{icon}</span>
                  <span>{label}</span>
                </Link>
              )
            })}
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-5 py-4 border-t border-white/10">
        <div className="text-[10px] font-mono text-slate-600">
          {org?.subscription_tier === 'trial' && (
            <div className="bg-[#e07b2e]/20 text-[#e07b2e] rounded px-2 py-1 mb-2 text-center font-bold">
              Trial — {org?.trial_ends_at ? Math.max(0, Math.ceil((new Date(org.trial_ends_at).getTime() - Date.now()) / 86400000)) : 0} days left
            </div>
          )}
          v1.0 · SiteOps
        </div>
      </div>
    </aside>
  )
}
