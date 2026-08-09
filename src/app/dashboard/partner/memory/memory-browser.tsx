'use client'

import { useMemo, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input, Label, Select, Textarea } from '@/components/forms/fields'
import { cn, formatDate } from '@/lib/utils'
import type { PCPFact, PCPKnowledge, PCPSourceType } from '@/types/pcp'

type Tab = 'model' | 'knowledge'

export function MemoryBrowser({
  facts: initialFacts,
  knowledge: initialKnowledge,
}: {
  facts: PCPFact[]
  knowledge: PCPKnowledge[]
}) {
  const [tab, setTab] = useState<Tab>('model')
  const [facts, setFacts] = useState(initialFacts)
  const [knowledge, setKnowledge] = useState(initialKnowledge)

  return (
    <div className="space-y-4">
      <div className="flex gap-1 border-b border-slate-200">
        <TabButton active={tab === 'model'} onClick={() => setTab('model')}>
          Living User Model · {facts.length}
        </TabButton>
        <TabButton active={tab === 'knowledge'} onClick={() => setTab('knowledge')}>
          Knowledge Base · {knowledge.length}
        </TabButton>
      </div>

      {tab === 'model' ? (
        <UserModelTab facts={facts} setFacts={setFacts} />
      ) : (
        <KnowledgeTab knowledge={knowledge} setKnowledge={setKnowledge} />
      )}
    </div>
  )
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'px-4 py-2.5 text-xs font-bold border-b-2 -mb-px transition-colors',
        active
          ? 'border-accent text-navy'
          : 'border-transparent text-slate-400 hover:text-slate-600',
      )}
    >
      {children}
    </button>
  )
}

// ── Living user model ─────────────────────────────────────────

function UserModelTab({
  facts,
  setFacts,
}: {
  facts: PCPFact[]
  setFacts: (f: PCPFact[]) => void
}) {
  const [pending, startTransition] = useTransition()

  const grouped = useMemo(() => {
    return facts.reduce<Record<string, PCPFact[]>>((acc, f) => {
      ;(acc[f.kind] ??= []).push(f)
      return acc
    }, {})
  }, [facts])

  function correct(fact: PCPFact) {
    const value = window.prompt(`Correct "${fact.key}":`, fact.value)
    if (value === null || value === fact.value) return

    startTransition(async () => {
      const res = await fetch('/api/pcp/user-model', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: fact.id, value }),
      })
      if (res.ok) {
        const { fact: updated } = await res.json()
        setFacts(facts.map((f) => (f.id === fact.id ? updated : f)))
      }
    })
  }

  function forget(fact: PCPFact) {
    if (!window.confirm(`Forget "${fact.key}"? The partner will stop assuming this.`)) return
    startTransition(async () => {
      const res = await fetch(`/api/pcp/user-model?id=${fact.id}`, { method: 'DELETE' })
      if (res.ok) setFacts(facts.filter((f) => f.id !== fact.id))
    })
  }

  if (facts.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
        <p className="text-sm text-slate-500">
          The user model is empty. It fills as the partner learns — every fact carries its evidence,
          its source and a confidence you can correct.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {Object.entries(grouped).map(([kind, items]) => (
        <section key={kind} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <header className="px-5 py-2.5 bg-slate-50 border-b border-slate-100">
            <h2 className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-widest">
              {kind} · {items.length}
            </h2>
          </header>
          <ul className="divide-y divide-slate-100">
            {items.map((f) => (
              <li key={f.id} className="px-5 py-3 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm text-navy">
                    <span className="font-mono text-xs text-slate-400">{f.key}</span> — {f.value}
                  </p>
                  {f.evidence && (
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                      Evidence: {f.evidence}
                    </p>
                  )}
                  <p className="text-[10px] font-mono text-slate-400 mt-1">
                    {f.source} · seen {f.times_observed}× · last {formatDate(f.last_seen_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={cn(
                      'text-[11px] font-mono px-2 py-0.5 rounded-full',
                      f.confidence >= 0.8
                        ? 'bg-emerald-50 text-emerald-600'
                        : f.confidence >= 0.5
                          ? 'bg-slate-100 text-slate-500'
                          : 'bg-accent-faint text-accent',
                    )}
                  >
                    {f.confidence.toFixed(2)}
                  </span>
                  <button
                    disabled={pending}
                    onClick={() => correct(f)}
                    className="text-[11px] font-mono text-brand hover:underline disabled:opacity-50"
                  >
                    Correct
                  </button>
                  <button
                    disabled={pending}
                    onClick={() => forget(f)}
                    className="text-[11px] font-mono text-red-500 hover:underline disabled:opacity-50"
                  >
                    Forget
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

// ── Persistent knowledge base ─────────────────────────────────

const SOURCE_TYPES: PCPSourceType[] = ['note', 'document', 'url', 'business_data', 'conversation']

function KnowledgeTab({
  knowledge,
  setKnowledge,
}: {
  knowledge: PCPKnowledge[]
  setKnowledge: (k: PCPKnowledge[]) => void
}) {
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({
    title: '',
    content: '',
    source_type: 'note' as PCPSourceType,
    source_ref: '',
    verification: '',
    is_primary_source: false,
  })

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/pcp/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? 'Could not save')
      setKnowledge([json.entry, ...knowledge])
      setShowForm(false)
      setForm({
        title: '',
        content: '',
        source_type: 'note',
        source_ref: '',
        verification: '',
        is_primary_source: false,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500 max-w-xl leading-relaxed">
          Primary sources with tracked provenance. Every entry records where it came from and how it
          was verified — the partner refuses to write one without that.
        </p>
        <Button size="sm" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : 'Add entry'}
        </Button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div>
            <Label required>Title</Label>
            <Input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Sparky Electrical day rate, FY26"
              required
            />
          </div>
          <div>
            <Label required>Content</Label>
            <Textarea
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="The knowledge itself, in full."
              required
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Source type</Label>
              <Select
                value={form.source_type}
                onChange={(e) =>
                  setForm({ ...form, source_type: e.target.value as PCPSourceType })
                }
              >
                {SOURCE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label required>Origin</Label>
              <Input
                value={form.source_ref}
                onChange={(e) => setForm({ ...form, source_ref: e.target.value })}
                placeholder="Quote Q-018, supplier email, sitework.com.au/rates"
                required
              />
            </div>
          </div>
          <div>
            <Label>How was this verified?</Label>
            <Input
              value={form.verification}
              onChange={(e) => setForm({ ...form, verification: e.target.value })}
              placeholder="Confirmed by phone with the supplier on 4 Aug"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={form.is_primary_source}
              onChange={(e) => setForm({ ...form, is_primary_source: e.target.checked })}
            />
            This is the original record, not a summary of one
          </label>

          {error && <p className="text-xs font-mono text-red-500">{error}</p>}

          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save to knowledge base'}
          </Button>
        </form>
      )}

      {knowledge.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
          <p className="text-sm text-slate-500">
            The knowledge base is empty. Add an entry, or let the partner build it as you work.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {knowledge.map((k) => (
            <article key={k.id} className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-start justify-between gap-4 mb-2">
                <h3 className="font-serif text-lg text-navy leading-snug">{k.title}</h3>
                <div className="flex items-center gap-2 shrink-0">
                  {k.is_primary_source && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600">
                      PRIMARY
                    </span>
                  )}
                  <span className="text-[10px] font-mono text-slate-400">
                    {k.confidence.toFixed(2)}
                  </span>
                </div>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
                {k.summary ?? k.content}
              </p>
              <footer className="mt-3 pt-3 border-t border-slate-100 text-[10px] font-mono text-slate-400 space-y-0.5">
                <p>
                  Origin: {String(k.provenance?.origin ?? k.source_ref ?? k.source_type)} ·{' '}
                  {formatDate(k.created_at)}
                </p>
                {k.provenance?.verification ? (
                  <p>Verified: {String(k.provenance.verification)}</p>
                ) : null}
              </footer>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
