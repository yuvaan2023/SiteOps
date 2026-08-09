'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { cn, formatCurrency } from '@/lib/utils'
import { LENSES } from '@/lib/pcp/lenses'
import { CORE_PRINCIPLES } from '@/lib/pcp/principles'
import type { BusinessSnapshot } from '@/lib/pcp/context'
import type { PCPFact, PCPSession } from '@/types/pcp'

interface Props {
  session: PCPSession
  facts: PCPFact[]
  business: BusinessSnapshot
  onSessionChange: (session: PCPSession) => void
}

export function WorkspaceRail({ session, facts, business, onSessionChange }: Props) {
  const [goal, setGoal] = useState(session.goal ?? '')
  const [scratch, setScratch] = useState(session.scratch ?? '')
  const [saving, startSaving] = useTransition()

  function patch(body: Record<string, unknown>) {
    startSaving(async () => {
      const res = await fetch(`/api/pcp/sessions/${session.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (res.ok) {
        const { session: updated } = await res.json()
        onSessionChange(updated)
      }
    })
  }

  function toggleLens(id: string) {
    const active = session.active_lenses ?? []
    const next = active.includes(id) ? active.filter((l) => l !== id) : [...active, id]
    patch({ active_lenses: next })
  }

  const goalFacts = facts.filter((f) => f.kind === 'goal')
  const patternFacts = facts.filter((f) => f.kind === 'pattern')
  const otherFacts = facts.filter((f) => f.kind !== 'goal' && f.kind !== 'pattern')

  return (
    <aside className="w-full lg:w-80 xl:w-96 shrink-0 space-y-4">
      {/* ── DYNAMIC WORKSPACE ─────────────────────────────── */}
      <Panel title="Dynamic Workspace" sub="live session context" accent>
        <div className="space-y-4">
          <div>
            <FieldLabel>Session goal</FieldLabel>
            <textarea
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              onBlur={() => goal !== (session.goal ?? '') && patch({ goal: goal || null })}
              placeholder="What are we actually trying to achieve?"
              rows={2}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs resize-y focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/10"
            />
          </div>

          <div>
            <FieldLabel>Temporary perspectives</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {LENSES.map((lens) => {
                const active = (session.active_lenses ?? []).includes(lens.id)
                return (
                  <button
                    key={lens.id}
                    title={lens.blurb}
                    disabled={saving}
                    onClick={() => toggleLens(lens.id)}
                    className={cn(
                      'text-[11px] font-mono px-2.5 py-1 rounded-full border transition-colors disabled:opacity-50',
                      active
                        ? 'bg-navy text-white border-navy'
                        : 'border-slate-200 text-slate-500 hover:border-brand hover:text-brand',
                    )}
                  >
                    {lens.icon} {lens.name}
                  </button>
                )
              })}
            </div>
            <p className="text-[10px] text-slate-400 mt-2 leading-relaxed">
              Lenses apply to this session only. They shape reasoning; they never write to memory.
            </p>
          </div>

          <div>
            <FieldLabel>Scratch</FieldLabel>
            <textarea
              value={scratch}
              onChange={(e) => setScratch(e.target.value)}
              onBlur={() => scratch !== (session.scratch ?? '') && patch({ scratch: scratch || null })}
              placeholder="Notes the partner should hold in mind this session…"
              rows={3}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs resize-y focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/10"
            />
          </div>
        </div>
      </Panel>

      {/* ── LIVING USER MODEL ─────────────────────────────── */}
      <Panel
        title="Living User Model"
        sub={`${facts.length} fact${facts.length === 1 ? '' : 's'}`}
        action={
          <Link href="/dashboard/partner/memory" className="text-[10px] font-mono text-brand hover:underline">
            Manage
          </Link>
        }
      >
        {facts.length === 0 ? (
          <p className="text-xs text-slate-400 leading-relaxed">
            Nothing learned yet. The partner builds this as you work — context, history, patterns
            and goals, each with its evidence.
          </p>
        ) : (
          <div className="space-y-3 max-h-72 overflow-y-auto scrollbar-hide">
            <FactGroup label="Goals" facts={goalFacts} />
            <FactGroup label="Patterns" facts={patternFacts} />
            <FactGroup label="Context" facts={otherFacts} />
          </div>
        )}
      </Panel>

      {/* ── BUSINESS GROUNDING ────────────────────────────── */}
      <Panel title="Live Business" sub="read at page load">
        <dl className="space-y-1.5">
          <Row label="Active projects" value={String(business.activeProjects)} />
          <Row
            label="At risk"
            value={business.atRiskProjects.length > 0 ? business.atRiskProjects.join(', ') : '—'}
            danger={business.atRiskProjects.length > 0}
          />
          <Row label="Open quotes" value={formatCurrency(business.openQuoteValue)} />
          <Row label="Unpaid invoices" value={formatCurrency(business.unpaidInvoiceValue)} />
          <Row
            label="Overdue"
            value={String(business.overdueInvoices.length)}
            danger={business.overdueInvoices.length > 0}
          />
          <Row label="Expenses 30d" value={formatCurrency(business.expensesLast30)} />
        </dl>
      </Panel>

      {/* ── CORE OPERATING PRINCIPLES ─────────────────────── */}
      <Panel title="Core Operating Principles" sub="guidance from principles">
        <ul className="space-y-2.5">
          {CORE_PRINCIPLES.map((p) => (
            <li key={p.id}>
              <p className="text-xs font-bold text-navy flex items-center gap-1.5">
                <span className="text-emerald-500">☑</span>
                {p.name}
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed pl-5">{p.statement}</p>
            </li>
          ))}
        </ul>
      </Panel>
    </aside>
  )
}

function Panel({
  title,
  sub,
  children,
  action,
  accent,
}: {
  title: string
  sub?: string
  children: React.ReactNode
  action?: React.ReactNode
  accent?: boolean
}) {
  return (
    <section
      className={cn(
        'bg-white rounded-xl border shadow-sm overflow-hidden',
        accent ? 'border-brand/30' : 'border-slate-200',
      )}
    >
      <header
        className={cn(
          'px-4 py-2.5 flex items-center justify-between border-b',
          accent ? 'bg-brand-faint border-brand/20' : 'bg-slate-50 border-slate-100',
        )}
      >
        <div>
          <h2 className="text-xs font-bold text-navy">{title}</h2>
          {sub && (
            <p className="text-[9px] font-mono text-slate-400 uppercase tracking-widest">{sub}</p>
          )}
        </div>
        {action}
      </header>
      <div className="p-4">{children}</div>
    </section>
  )
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-mono font-medium text-slate-500 uppercase tracking-widest mb-1.5">
      {children}
    </p>
  )
}

function FactGroup({ label, facts }: { label: string; facts: PCPFact[] }) {
  if (facts.length === 0) return null
  return (
    <div>
      <p className="text-[9px] font-mono text-slate-400 uppercase tracking-widest mb-1">{label}</p>
      <ul className="space-y-1.5">
        {facts.map((f) => (
          <li key={f.id} title={f.evidence ?? undefined} className="text-[11px] leading-relaxed">
            <span className="font-mono text-slate-400">{f.key}</span>
            <span className="text-slate-600"> — {f.value}</span>
            <span
              className={cn(
                'ml-1 font-mono',
                f.confidence >= 0.8
                  ? 'text-emerald-500'
                  : f.confidence >= 0.5
                    ? 'text-slate-400'
                    : 'text-accent',
              )}
            >
              {f.confidence.toFixed(2)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Row({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-[11px] font-mono text-slate-400 shrink-0">{label}</dt>
      <dd
        className={cn(
          'text-xs font-bold text-right truncate',
          danger ? 'text-red-600' : 'text-navy',
        )}
      >
        {value}
      </dd>
    </div>
  )
}
