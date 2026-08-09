'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { getPrinciple } from '@/lib/pcp/principles'
import type { PCPFeedbackRating, PCPOutput, PCPOutputKind } from '@/types/pcp'

/** The four output classes from the architecture, with their presentation. */
const KIND_META: Record<PCPOutputKind, { label: string; icon: string; accent: string; bar: string }> = {
  content: {
    label: 'Create & Transform',
    icon: '📄',
    accent: 'text-brand',
    bar: 'border-l-brand',
  },
  plan: {
    label: 'Deploy Plan',
    icon: '🧭',
    accent: 'text-emerald-600',
    bar: 'border-l-emerald-500',
  },
  suggestion: {
    label: 'Reframe & Suggest',
    icon: '💡',
    accent: 'text-accent',
    bar: 'border-l-accent',
  },
  metacognition: {
    label: 'Metacognitive Feedback',
    icon: '🧠',
    accent: 'text-purple-600',
    bar: 'border-l-purple-500',
  },
}

const RATINGS: { id: PCPFeedbackRating; label: string }[] = [
  { id: 'useful', label: 'Useful' },
  { id: 'reframed_me', label: 'Changed my mind' },
  { id: 'not_useful', label: 'Not useful' },
  { id: 'wrong', label: 'Wrong' },
]

export function OutputCard({ output }: { output: PCPOutput }) {
  const [rated, setRated] = useState<PCPFeedbackRating | null>(null)
  const [saving, setSaving] = useState(false)
  const [expanded, setExpanded] = useState(output.body.length < 900)

  const meta = KIND_META[output.kind] ?? KIND_META.content
  const principleId = output.metadata?.principle as string | undefined
  const principle = principleId ? getPrinciple(principleId) : undefined

  async function rate(rating: PCPFeedbackRating) {
    setSaving(true)
    try {
      const res = await fetch('/api/pcp/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ output_id: output.id, rating }),
      })
      if (res.ok) setRated(rating)
    } finally {
      setSaving(false)
    }
  }

  const body = expanded ? output.body : `${output.body.slice(0, 900)}…`

  return (
    <div className={cn('bg-white rounded-xl border border-slate-200 border-l-4 shadow-sm', meta.bar)}>
      <div className="px-5 pt-4 pb-3 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p
            className={cn(
              'text-[10px] font-mono font-bold uppercase tracking-widest mb-1',
              meta.accent,
            )}
          >
            {meta.icon} {meta.label}
          </p>
          <h3 className="font-serif text-lg text-navy leading-snug">{output.title}</h3>
        </div>
        {principle && (
          <span
            title={principle.statement}
            className="shrink-0 text-[10px] font-mono px-2 py-1 rounded-full bg-slate-100 text-slate-500"
          >
            {principle.name}
          </span>
        )}
      </div>

      <div className="px-5 pb-4">
        {output.format === 'code' ? (
          <pre className="bg-navy text-slate-100 rounded-lg p-4 overflow-x-auto text-xs font-mono leading-relaxed">
            <code>{body}</code>
          </pre>
        ) : (
          <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{body}</div>
        )}

        {!expanded && (
          <button
            onClick={() => setExpanded(true)}
            className="mt-2 text-xs font-mono text-brand hover:underline"
          >
            Show all
          </button>
        )}
      </div>

      {/* Compounding feedback loop — ratings feed the next turn's context */}
      <div className="px-5 py-3 border-t border-slate-100 flex items-center gap-2 flex-wrap">
        {rated ? (
          <span className="text-[11px] font-mono text-emerald-600">
            ✓ Recorded — this shapes what the partner does next
          </span>
        ) : (
          <>
            <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest mr-1">
              Feedback
            </span>
            {RATINGS.map((r) => (
              <button
                key={r.id}
                disabled={saving}
                onClick={() => rate(r.id)}
                className="text-[11px] font-mono px-2.5 py-1 rounded-full border border-slate-200 text-slate-500 hover:border-brand hover:text-brand transition-colors disabled:opacity-50"
              >
                {r.label}
              </button>
            ))}
          </>
        )}
      </div>
    </div>
  )
}
