'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter, useSearchParams } from 'next/navigation'
import { FormField, FormSection, FormGrid, Input, Select, Textarea } from '@/components/forms/fields'
import { formatCurrency, addDays, todayISO } from '@/lib/utils'
import type { Client, Project } from '@/types'

interface LineItem { id: string; description: string; quantity: number; unit_rate: number }

export default function NewQuotePage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createClient()
  const [saving, setSaving] = useState(false)
  const [clients, setClients] = useState<{id:string;company:string;contact_name?:string;email?:string;payment_terms?:string}[]>([])
  const [projects, setProjects] = useState<{id:string;name:string}[]>([])
  const [orgId, setOrgId] = useState<string>('')
  const [quoteNum, setQuoteNum] = useState('Q-001')

  // Form state
  const [clientId, setClientId] = useState(searchParams.get('clientId') || '')
  const [projectId, setProjectId] = useState('')
  const [subject, setSubject] = useState('')
  const [type, setType] = useState('Quote')
  const [date, setDate] = useState(todayISO())
  const [validUntil, setValidUntil] = useState(addDays(todayISO(), 30))
  const [location, setLocation] = useState('')
  const [gstRate, setGstRate] = useState(0.10)
  const [status, setStatus] = useState('Draft')
  const [paymentTerms, setPaymentTerms] = useState('30 days from invoice')
  const [inclusions, setInclusions] = useState('')
  const [exclusions, setExclusions] = useState('')
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState<LineItem[]>([
    { id: '1', description: '', quantity: 1, unit_rate: 0 },
    { id: '2', description: '', quantity: 1, unit_rate: 0 },
  ])

  // AI Generator state
  const [showAI, setShowAI] = useState(searchParams.get('ai') === '1')
  const [aiDesc, setAiDesc] = useState('')
  const [aiTrade, setAiTrade] = useState('Electrical')
  const [aiState, setAiState] = useState('QLD')
  const [aiMargin, setAiMargin] = useState(25)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')

  const subtotal = items.reduce((s, i) => s + i.quantity * i.unit_rate, 0)
  const gstAmount = subtotal * gstRate
  const total = subtotal + gstAmount

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
      if (!member?.org_id) return
      setOrgId(member.org_id)
      const [{ data: cls }, { data: pjs }, { data: org }] = await Promise.all([
        supabase.from('clients').select('id,company,contact_name,email,payment_terms').eq('org_id', member.org_id).eq('type', 'Client').order('company'),
        supabase.from('projects').select('id,name').eq('org_id', member.org_id).order('name'),
        supabase.from('organisations').select('default_payment_terms,default_gst_rate,quote_validity_days').eq('id', member.org_id).single(),
      ])
      setClients(cls || [])
      setProjects(pjs || [])
      if (org) {
        setPaymentTerms(org.default_payment_terms || '30 days from invoice')
        setGstRate(org.default_gst_rate || 0.10)
        setValidUntil(addDays(todayISO(), org.quote_validity_days || 30))
      }
      // Get next quote number
      const { count } = await supabase.from('quotes').select('id', { count: 'exact' }).eq('org_id', member.org_id)
      setQuoteNum(`Q-${String((count || 0) + 1).padStart(3, '0')}`)
    }
    load()
  }, [])

  function addItem() {
    setItems(prev => [...prev, { id: Date.now().toString(), description: '', quantity: 1, unit_rate: 0 }])
  }

  function removeItem(id: string) {
    setItems(prev => prev.filter(i => i.id !== id))
  }

  function updateItem(id: string, field: keyof LineItem, value: string | number) {
    setItems(prev => prev.map(i => i.id === id ? { ...i, [field]: value } : i))
  }

  async function generateAIQuote() {
    if (!aiDesc.trim()) { setAiError('Please describe the job'); return }
    setAiLoading(true); setAiError('')
    try {
      const res = await fetch('/api/ai-quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: aiDesc, trade: aiTrade, state: aiState, tone: 'Professional & detailed', margin: aiMargin }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      // Populate form
      setSubject(aiDesc.substring(0, 100))
      setInclusions((data.inclusions || []).join('\n'))
      setExclusions((data.exclusions || []).join('\n'))
      setNotes(data.notes || '')
      setPaymentTerms(data.payment_terms || paymentTerms)
      setItems(data.items.map((item: { description: string; quantity: number; unit_rate: number }, i: number) => ({
        id: String(i + 1), description: item.description, quantity: item.quantity, unit_rate: item.unit_rate,
      })))
      setShowAI(false)
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI generation failed')
    } finally {
      setAiLoading(false)
    }
  }

  async function handleSave(saveStatus: string) {
    if (!subject.trim() || !clientId) { alert('Client and subject are required'); return }
    const validItems = items.filter(i => i.description.trim())
    if (!validItems.length) { alert('Add at least one line item'); return }
    setSaving(true)
    try {
      const { data: quote, error: qErr } = await supabase.from('quotes').insert({
        org_id: orgId, client_id: clientId, project_id: projectId || null,
        number: quoteNum, type, subject, date, valid_until: validUntil,
        location, gst_rate: gstRate, subtotal, gst_amount: gstAmount, total,
        status: saveStatus, payment_terms: paymentTerms, inclusions, exclusions, notes,
      }).select().single()
      if (qErr) throw qErr
      await supabase.from('quote_items').insert(
        validItems.map((item, idx) => ({
          quote_id: quote.id, org_id: orgId, description: item.description,
          quantity: item.quantity, unit_rate: item.unit_rate,
          line_total: item.quantity * item.unit_rate, sort_order: idx,
        }))
      )
      router.push(`/dashboard/quotes/${quote.id}`)
    } catch (err) {
      alert('Save failed: ' + (err instanceof Error ? err.message : 'Unknown error'))
      setSaving(false)
    }
  }

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-serif)' }}>New Quote</h1>
          <p className="text-sm text-slate-500 font-mono mt-0.5">{quoteNum}</p>
        </div>
        <button onClick={() => setShowAI(!showAI)}
          className="bg-[#0d1b2a] hover:bg-[#1a2e45] text-white px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2">
          🤖 {showAI ? 'Hide AI' : 'AI Generate'}
        </button>
      </div>

      {/* AI Generator panel */}
      {showAI && (
        <div className="bg-gradient-to-br from-[#0d1b2a] to-[#1a3a6e] rounded-xl p-6 text-white">
          <h2 className="font-bold text-lg mb-1">🤖 AI Quote Generator</h2>
          <p className="text-slate-400 text-sm mb-5">Describe the job in plain English — Claude generates professional line items with Australian market rates.</p>
          <div className="grid grid-cols-3 gap-4 mb-4">
            <div className="col-span-3">
              <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5">Job Description *</label>
              <textarea value={aiDesc} onChange={e => setAiDesc(e.target.value)} rows={4}
                className="w-full bg-white/10 border border-white/20 rounded-lg px-4 py-3 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-white/50 resize-none"
                placeholder="e.g. Supply and install 3-phase switchboard upgrade at commercial warehouse in Brisbane. New 200A main switch, 12-way DB, RCDs on all circuits, test and commission..." />
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5">Trade</label>
              <select value={aiTrade} onChange={e => setAiTrade(e.target.value)}
                className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none">
                {['Electrical','Civil / Earthworks','Mechanical','Plumbing','Communications / Data','General Construction'].map(t => <option key={t} className="text-black">{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5">State</label>
              <select value={aiState} onChange={e => setAiState(e.target.value)}
                className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none">
                {['QLD','NSW','VIC','SA','WA','ACT','NT','TAS'].map(s => <option key={s} className="text-black">{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5">Target Margin %</label>
              <input type="number" value={aiMargin} onChange={e => setAiMargin(parseInt(e.target.value))} min={0} max={100}
                className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none" />
            </div>
          </div>
          {aiError && <p className="text-red-400 text-sm font-mono mb-3">{aiError}</p>}
          <button onClick={generateAIQuote} disabled={aiLoading}
            className="bg-[#e07b2e] hover:bg-[#f5a053] text-white px-6 py-2.5 rounded-lg font-bold text-sm disabled:opacity-50 transition-colors">
            {aiLoading ? '⚙️ Generating...' : '✨ Generate Quote'}
          </button>
        </div>
      )}

      {/* Quote details */}
      <FormSection title="Quote Details" icon="📋">
        <FormGrid cols={3}>
          <FormField label="Type">
            <Select value={type} onChange={e => setType(e.target.value)}>
              <option>Quote</option><option>Variation</option><option>Proposal</option>
            </Select>
          </FormField>
          <FormField label="Quote Number">
            <Input value={quoteNum} readOnly className="bg-slate-50" />
          </FormField>
          <FormField label="Status">
            <Select value={status} onChange={e => setStatus(e.target.value)}>
              <option>Draft</option><option>Sent</option><option>Approved</option><option>Rejected</option><option>On Hold</option>
            </Select>
          </FormField>
          <FormField label="Client" required className="col-span-2">
            <Select value={clientId} onChange={e => setClientId(e.target.value)}>
              <option value="">Select client...</option>
              {clients.map(c => <option key={c.id} value={c.id}>{c.company}</option>)}
            </Select>
          </FormField>
          <FormField label="Project">
            <Select value={projectId} onChange={e => setProjectId(e.target.value)}>
              <option value="">No project</option>
              {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </FormField>
          <FormField label="Subject / Scope" required className="col-span-3">
            <Input value={subject} onChange={e => setSubject(e.target.value)} placeholder="e.g. Electrical installation — Westfield Civil Package" />
          </FormField>
          <FormField label="Quote Date">
            <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
          </FormField>
          <FormField label="Valid Until">
            <Input type="date" value={validUntil} onChange={e => setValidUntil(e.target.value)} />
          </FormField>
          <FormField label="Site Location">
            <Input value={location} onChange={e => setLocation(e.target.value)} placeholder="Site address or project name" />
          </FormField>
        </FormGrid>
      </FormSection>

      {/* Line items */}
      <FormSection title="Line Items" icon="📝">
        <div className="grid grid-cols-[1fr_80px_120px_120px_36px] gap-2 mb-2 px-1">
          {['Description','Qty','Unit Rate ($)','Line Total',''].map(h => (
            <div key={h} className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">{h}</div>
          ))}
        </div>
        <div className="space-y-2">
          {items.map(item => (
            <div key={item.id} className="grid grid-cols-[1fr_80px_120px_120px_36px] gap-2 items-center">
              <input value={item.description} onChange={e => updateItem(item.id, 'description', e.target.value)}
                placeholder="Description of work..."
                className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#1e5f99] w-full" />
              <input type="number" value={item.quantity} min={0} step={0.5}
                onChange={e => updateItem(item.id, 'quantity', parseFloat(e.target.value) || 0)}
                className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#1e5f99] text-center" />
              <input type="number" value={item.unit_rate} min={0} step={0.01}
                onChange={e => updateItem(item.id, 'unit_rate', parseFloat(e.target.value) || 0)}
                className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#1e5f99] text-right" />
              <input value={formatCurrency(item.quantity * item.unit_rate, 2)} readOnly
                className="border border-slate-100 rounded-lg px-3 py-2 text-sm bg-slate-50 font-bold text-right" />
              <button onClick={() => removeItem(item.id)}
                className="w-8 h-8 flex items-center justify-center text-red-400 hover:bg-red-50 rounded-full text-lg transition-colors">×</button>
            </div>
          ))}
        </div>
        <button onClick={addItem} className="mt-3 text-sm text-[#1e5f99] hover:underline font-bold">+ Add Line Item</button>

        {/* Totals */}
        <div className="mt-5 flex justify-end">
          <div className="w-72 bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2">
            <div className="flex justify-between text-sm text-slate-600 font-mono">
              <span>Subtotal (ex GST)</span><span className="font-bold">{formatCurrency(subtotal, 2)}</span>
            </div>
            <div className="flex justify-between text-sm text-slate-600 font-mono items-center">
              <span>GST</span>
              <div className="flex items-center gap-2">
                <select value={gstRate} onChange={e => setGstRate(parseFloat(e.target.value))}
                  className="text-xs border border-slate-200 rounded px-1 py-0.5">
                  <option value="0.10">10%</option><option value="0">0%</option>
                </select>
                <span className="font-bold">{formatCurrency(gstAmount, 2)}</span>
              </div>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2" style={{ fontFamily: 'var(--font-serif)' }}>
              <span className="text-base font-bold">TOTAL</span>
              <span className="text-xl font-bold text-[#0d1b2a]">{formatCurrency(total, 2)}</span>
            </div>
          </div>
        </div>
      </FormSection>

      {/* Terms & notes */}
      <FormSection title="Terms & Notes" icon="📄">
        <FormGrid cols={2}>
          <FormField label="Payment Terms">
            <Select value={paymentTerms} onChange={e => setPaymentTerms(e.target.value)}>
              <option>14 days from invoice</option>
              <option>30 days from invoice</option>
              <option>50% upfront, 50% on completion</option>
              <option>Progress claims</option>
            </Select>
          </FormField>
          <div />
          <FormField label="Inclusions">
            <Textarea value={inclusions} onChange={e => setInclusions(e.target.value)} placeholder="What is included in this quote..." />
          </FormField>
          <FormField label="Exclusions">
            <Textarea value={exclusions} onChange={e => setExclusions(e.target.value)} placeholder="What is NOT included (important for variations)..." />
          </FormField>
          <FormField label="Notes to Client" className="col-span-2">
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Any additional conditions or notes..." />
          </FormField>
        </FormGrid>
      </FormSection>

      {/* Actions */}
      <div className="flex gap-3 pb-8">
        <button onClick={() => router.back()} className="border border-slate-200 text-slate-600 px-5 py-2.5 rounded-lg font-bold text-sm hover:bg-slate-50">Cancel</button>
        <button onClick={() => handleSave('Draft')} disabled={saving}
          className="border border-slate-300 text-slate-700 px-5 py-2.5 rounded-lg font-bold text-sm hover:bg-slate-50 disabled:opacity-50">
          Save Draft
        </button>
        <button onClick={() => handleSave('Sent')} disabled={saving}
          className="bg-[#1e5f99] hover:bg-[#2878c4] text-white px-6 py-2.5 rounded-lg font-bold text-sm disabled:opacity-50 transition-colors">
          {saving ? 'Saving...' : 'Save & View Quote →'}
        </button>
      </div>
    </div>
  )
}
