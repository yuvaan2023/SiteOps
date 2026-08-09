'use client'

import { cn } from '@/lib/utils'
import type { PCPCyclePhase, PCPPerception, PCPPlan } from '@/types/pcp'

export interface TraceEntry {
  kind: 'tool' | 'tool_result' | 'note'
  label: string
}

export interface LiveCycle {
  iteration: number
  phase: PCPCyclePhase
  perception?: PCPPerception
  plan?: PCPPlan
  trace: TraceEntry[]
  stopReason?: string
}

const PHASES: { id: PCPCyclePhase; label: string; sub: string }[] = [
  { id: 'perception', label: 'Perception', sub: 'read the situation' },
  { id: 'planning', label: 'Planning & Reasoning', sub: 'decide the approach' },
  { id: 'action', label: 'Action', sub: 'execute & emit' },
]

const PHASE_ORDER: Record<PCPCyclePhase, number> = {
  perception: 0,
  planning: 1,
  action: 2,
}

/**
 * Renders one pass of the autonomous cognitive loop. The three phases light
 * up in sequence so the reasoning is inspectable rather than hidden.
 */
export function LoopTrace({ cycle, running }: { cycle: LiveCycle; running: boolean }) {
  const currentIndex = PHASE_ORDER[cycle.phase]

  return (
    <div className="border border-slate-200 rounded-xl bg-slate-50/70 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 bg-navy text-white">
        <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-slate-300">
          Cognitive loop · cycle {cycle.iteration + 1}
        </span>
        {cycle.stopReason ? (
          <span className="font-mono text-[10px] text-emerald-300">{cycle.stopReason}</span>
        ) : running ? (
          <span className="font-mono text-[10px] text-accent-light animate-pulse">running</span>
        ) : null}
      </div>

      {/* Phase rail */}
      <div className="flex border-b border-slate-200 bg-white">
        {PHASES.map((phase, i) => {
          const done = cycle.stopReason ? true : i < currentIndex
          const active = !cycle.stopReason && i === currentIndex
          return (
            <div
              key={phase.id}
              className={cn(
                'flex-1 px-4 py-3 border-r border-slate-100 last:border-r-0 transition-colors',
                active && 'bg-brand-faint',
                done && 'bg-white',
              )}
            >
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'w-2 h-2 rounded-full shrink-0',
                    done ? 'bg-emerald-500' : active ? 'bg-accent animate-pulse' : 'bg-slate-300',
                  )}
                />
                <span
                  className={cn(
                    'text-xs font-bold',
                    done || active ? 'text-navy' : 'text-slate-400',
                  )}
                >
                  {phase.label}
                </span>
              </div>
              <p className="text-[10px] font-mono text-slate-400 mt-1 pl-4">{phase.sub}</p>
            </div>
          )
        })}
      </div>

      <div className="p-4 space-y-3">
        {cycle.perception && (
          <TraceSection title="Perceived">
            <TraceList items={cycle.perception.observations} />
            {cycle.perception.gaps.length > 0 && (
              <p className="text-[11px] font-mono text-accent mt-1.5">
                Gaps: {cycle.perception.gaps.join(' · ')}
              </p>
            )}
          </TraceSection>
        )}

        {cycle.plan && (
          <TraceSection title={`Plan — ${cycle.plan.goal}`}>
            <ol className="space-y-1">
              {cycle.plan.steps.map((s, i) => (
                <li key={i} className="text-xs text-slate-600 leading-relaxed">
                  <span className="font-mono text-slate-400 mr-1.5">{i + 1}.</span>
                  {s.step}
                  <span className="text-slate-400"> — {s.why}</span>
                </li>
              ))}
            </ol>
            {cycle.plan.risks.length > 0 && (
              <p className="text-[11px] font-mono text-red-500 mt-1.5">
                Risks: {cycle.plan.risks.join(' · ')}
              </p>
            )}
          </TraceSection>
        )}

        {cycle.trace.length > 0 && (
          <TraceSection title="Actions">
            <ul className="space-y-1">
              {cycle.trace.map((t, i) => (
                <li key={i} className="text-xs font-mono flex items-start gap-2">
                  <span className={t.kind === 'tool' ? 'text-brand' : 'text-emerald-600'}>
                    {t.kind === 'tool' ? '→' : '✓'}
                  </span>
                  <span className="text-slate-600">{t.label}</span>
                </li>
              ))}
            </ul>
          </TraceSection>
        )}
      </div>
    </div>
  )
}

function TraceSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-widest mb-1.5">
        {title}
      </p>
      {children}
    </div>
  )
}

function TraceList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1">
      {items.map((item, i) => (
        <li key={i} className="text-xs text-slate-600 leading-relaxed flex gap-2">
          <span className="text-slate-300">•</span>
          {item}
        </li>
      ))}
    </ul>
  )
}
