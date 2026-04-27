'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter, useSearchParams } from 'next/navigation'
import { FormField, FormSection, FormGrid, Input, Select, Textarea } from '@/components/forms/fields'
import { formatCurrency, addDays, todayISO } from '@/lib/utils'
import type { Client, Project } from '@/types'

interface LineItem { id: string; description: string; quantity: number; unit_rate: number }

export default function NewInvoicePage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createClient()
  const [saving, setSaving] = useState(false)
  const [clients, setClients] = useState<{id:string;company:string;contact_name?:string;email?:string;payment_terms?:string}[]>([])
  const [projects, setProjects] = useState<{id:string;name:string}[]>([])
  const [orgId, setOrgId] = useState('')
  const [invNum, setInvNum] = useState('INV-001')
  const [clientId, setClientId] = useState(searchParams.get('clientId') || '')
  const [projectId, setProjectId] = useState('')
  const [quoteId, setQuoteId] = useState(searchParams.get('quoteId') || '')
  const [description, setDescription] = useState('')
  const [contactName, setContactName] = useState('')
  const [issueDate, setIssueDate] = useState(todayISO())
  const [dueDate, setDueDate] = useState(addDays(todayISO(), 30))
  const [gstRate, setGstRate] = useState(0.10)
  const [status, setStatus] = useState('Draft')
  const [paymentTerms, setPaymentTerms] = useState('30 days from invoice')
  const [bankName, setBankName] = useState('')
  const [bankBsb, setBankBsb] = useState('')
  const [bankAccount, setBankAccount] = useState('')
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState<LineItem[]>([
    { id: '1', description: '', quantity: 1, unit_rate: 0 },
    { id: '2', description: '', quantity: 1, unit_rate: 0 },
  ])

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
        supabase.from('clients').select('id,company,contact_name,email').eq('org_id', member.org_id).eq('type', 'Client').order('company'),
        supabase.from('projects').select('id,name').eq('org_id', member.org_id),
        supabase.from('organisations').select('*').eq('id', member.org_id).single(),
      ])
      setClients(cls || [])
      setProjects(pjs || [])
      if (org) {
        setPaymentTerms(org.default_payment_terms || '30 days from invoice')
        setGstRate(org.default_gst_rate || 0.10)
        setBankName(org.bank_name || '')
        setBankBsb(org.bank_bsb || '')
        setBankAccount(org.bank_account || '')
      }
      const { count } = await supabase.from('invoices').select('id', { count: 'exact' }).eq('org_id', member.org_id)
      setInvNum(`INV-${String((count || 0) + 1).padStart(3, '0')}`)

      // If coming from a quote, pre-populate
      const qId = searchParams.get('quoteId')
      if (qId) {
        const { data: q } = await supabase.from('quotes').select('*, items:quote_items(*)').eq('id', qId).single()
        if (q) {
          setClientId(q.client_id || '')
          setProjectId(q.project_id || '')
          setDescription(q.subject)
          setContactName(q.contact_name || '')
          setGstRate(q.gst_rate)
          setPaymentTerms(q.payment_terms)
          setItems((q.items || []).map((i: { id: string; description: string; quantity: number; unit_rate: number }, idx: number) => ({
            id: String(idx + 1), description: i.description, quantity: i.quantity, unit_rate: i.unit_rate,
          })))
        }
      }
    }
    load()
  }, [])

  function addItem() { setItems(p => [...p, { id: Date.now().toString(), description: '', quantity: 1, unit_rate: 0 }]) }
  function removeItem(id: string) { setItems(p => p.filter(i => i.id !== id)) }
  function updateItem(id: string, field: keyof LineItem, value: string | number) {
    setItems(p => p.map(i => i.id === id ? { ...i, [field]: value } : i))
  }

  async function handleSave(saveStatus: string) {
    if (!description.trim() || !clientId) { alert('Client and description required'); return }
    const validItems = items.filter(i => i.description.trim())
    if (!validItems.length) { alert('Add at least one line item'); return }
    setSaving(true)
    try {
      const { data: inv, error } = await supabase.from('invoices').insert({
        org_id: orgId, client_id: clientId, project_id: projectId || null,
        quote_id: quoteId || null, number: invNum, description,
        contact_name: contactName, issue_date: issueDate, due_date: dueDate,
        gst_rate: gstRate, subtotal, gst_amount: gstAmount, total,
        status: saveStatus, payment_terms: paymentTerms,
        bank_name: bankName, bank_bsb: bankBsb, bank_account: bankAccount, notes,
      }).select().single()
      if (error) throw error
      await supabase.from('invoice_items').insert(
        validItems.map((item, idx) => ({
          invoice_id: inv.id, org_id: orgId, description: item.description,
          quantity: item.quantity, unit_rate: item.unit_rate,
          line_total: item.quantity * item.unit_rate, sort_order: idx,
        }))
      )
      router.push(`/dashboard/invoices/${inv.id}`)
    } catch (err) {
      alert('Save failed: ' + (err instanceof Error ? err.message : 'Unknown'))
      setSaving(false)
    }
  }

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-serif)' }}>New Invoice</h1>
          <p className="text-sm text-slate-500 font-mono mt-0.5">{invNum}</p>
        </div>
      </div>

      <FormSection title="Invoice Details" icon="🧾">
        <FormGrid cols={3}>
          <FormField label="Invoice Number">
            <Input value={invNum} readOnly className="bg-slate-50" />
          </FormField>
          <FormField label="Client" required className="col-span-2">
            <Select value={clientId} onChange={e => setClientId(e.target.value)}>
              <option value="">Select client...</option>
              {clients.map(c => <option key={c.id} value={c.id}>{c.company}</option>)}
            </Select>
          </FormField>
          <FormField label="Description" required className="col-span-3">
            <Input value={description} onChange={e => setDescription(e.target.value)} placeholder="e.g. Electrical installation — Riverside Substation Stage 2" />
          </FormField>
          <FormField label="Contact Person">
            <Input value={contactName} onChange={e => setContactName(e.target.value)} placeholder="Contact name" />
          </FormField>
          <FormField label="Project">
            <Select value={projectId} onChange={e => setProjectId(e.target.value)}>
              <option value="">No project</option>
              {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </FormField>
          <FormField label="Status">
            <Select value={status} onChange={e => setStatus(e.target.value)}>
              <option>Draft</option><option>Sent</option><option>Paid</option><option>Overdue</option><option>Disputed</option>
            </Select>
          </FormField>
          <FormField label="Issue Date">
            <Input type="date" value={issueDate} onChange={e => setIssueDate(e.target.value)} />
          </FormField>
          <FormField label="Due Date">
            <Input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} />
          </FormField>
          <FormField label="Payment Terms">
            <Select value={paymentTerms} onChange={e => setPaymentTerms(e.target.value)}>
              <option>14 days from invoice</option>
              <option>30 days from invoice</option>
              <option>Progress claim</option>
              <option>COD</option>
            </Select>
          </FormField>
        </FormGrid>
      </FormSection>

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
                className="w-8 h-8 flex items-center justify-center text-red-400 hover:bg-red-50 rounded-full text-lg">×</button>
            </div>
          ))}
        </div>
        <button onClick={addItem} className="mt-3 text-sm text-[#1e5f99] hover:underline font-bold">+ Add Line Item</button>
        <div className="mt-5 flex justify-end">
          <div className="w-72 bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2">
            <div className="flex justify-between text-sm text-slate-600 font-mono">
              <span>Subtotal (ex GST)</span><span className="font-bold">{formatCurrency(subtotal, 2)}</span>
            </div>
            <div className="flex justify-between text-sm text-slate-600 font-mono items-center">
              <span>GST</span>
              <div className="flex items-center gap-2">
                <select value={gstRate} onChange={e => setGstRate(parseFloat(e.target.value))} className="text-xs border border-slate-200 rounded px-1 py-0.5">
                  <option value="0.10">10%</option><option value="0">0%</option>
                </select>
                <span className="font-bold">{formatCurrency(gstAmount, 2)}</span>
              </div>
            </div>
            <div className="flex justify-between border-t-2 border-[#0d1b2a] pt-2" style={{ fontFamily: 'var(--font-serif)' }}>
              <span className="text-base font-bold">AMOUNT DUE</span>
              <span className="text-xl font-bold text-[#0d1b2a]">{formatCurrency(total, 2)}</span>
            </div>
          </div>
        </div>
      </FormSection>

      <FormSection title="Payment Details" icon="🏦">
        <FormGrid cols={3}>
          <FormField label="Bank Account Name">
            <Input value={bankName} onChange={e => setBankName(e.target.value)} placeholder="Your account name" />
          </FormField>
          <FormField label="BSB">
            <Input value={bankBsb} onChange={e => setBankBsb(e.target.value)} placeholder="XXX-XXX" />
          </FormField>
          <FormField label="Account Number">
            <Input value={bankAccount} onChange={e => setBankAccount(e.target.value)} placeholder="XXXXXXXX" />
          </FormField>
          <FormField label="Notes" className="col-span-3">
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Payment instructions or additional notes..." />
          </FormField>
        </FormGrid>
      </FormSection>

      <div className="flex gap-3 pb-8">
        <button onClick={() => router.back()} className="border border-slate-200 text-slate-600 px-5 py-2.5 rounded-lg font-bold text-sm hover:bg-slate-50">Cancel</button>
        <button onClick={() => handleSave('Draft')} disabled={saving}
          className="border border-slate-300 text-slate-700 px-5 py-2.5 rounded-lg font-bold text-sm hover:bg-slate-50 disabled:opacity-50">Save Draft</button>
        <button onClick={() => handleSave('Sent')} disabled={saving}
          className="bg-[#1e5f99] hover:bg-[#2878c4] text-white px-6 py-2.5 rounded-lg font-bold text-sm disabled:opacity-50">
          {saving ? 'Saving...' : 'Save & View Invoice →'}
        </button>
      </div>
    </div>
  )
}
