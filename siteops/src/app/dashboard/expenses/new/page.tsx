'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { FormField, FormSection, FormGrid, Input, Select, Textarea } from '@/components/forms/fields'
import { formatCurrency, todayISO } from '@/lib/utils'
import type { Client, Project } from '@/types'

const CATEGORIES = ['Labour','Materials','Plant & Equipment','Subcontractor','Overhead','Vehicle','Insurance','Software & Tools','Other']

export default function NewExpensePage() {
  const router = useRouter()
  const supabase = createClient()
  const [saving, setSaving] = useState(false)
  const [clients, setClients] = useState<{id:string;company:string;contact_name?:string;email?:string;payment_terms?:string}[]>([])
  const [projects, setProjects] = useState<{id:string;name:string}[]>([])
  const [orgId, setOrgId] = useState('')
  const [date, setDate] = useState(todayISO())
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('')
  const [projectId, setProjectId] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const [amount, setAmount] = useState(0)
  const [gstRate, setGstRate] = useState(0.10)
  const [receiptRef, setReceiptRef] = useState('')
  const [notes, setNotes] = useState('')

  const gstAmount = amount * gstRate
  const totalIncGst = amount + gstAmount

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
      if (!member?.org_id) return
      setOrgId(member.org_id)
      const [{ data: cls }, { data: pjs }] = await Promise.all([
        supabase.from('clients').select('id,company').eq('org_id', member.org_id).in('type', ['Supplier','Subcontractor']).order('company'),
        supabase.from('projects').select('id,name').eq('org_id', member.org_id).order('name'),
      ])
      setClients(cls || [])
      setProjects(pjs || [])
    }
    load()
  }, [])

  async function handleSave() {
    if (!description.trim() || !category || !amount) { alert('Description, category and amount are required'); return }
    setSaving(true)
    try {
      await supabase.from('expenses').insert({
        org_id: orgId, date, description, category,
        project_id: projectId || null, supplier_id: supplierId || null,
        amount, gst_rate: gstRate, gst_amount: gstAmount, total_inc_gst: totalIncGst,
        receipt_ref: receiptRef, notes,
      })
      router.push('/dashboard/expenses')
    } catch (err) {
      alert('Save failed: ' + (err instanceof Error ? err.message : 'Unknown'))
      setSaving(false)
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-serif)' }}>Add Expense</h1>
      </div>
      <FormSection title="Expense Details" icon="💸">
        <FormGrid cols={2}>
          <FormField label="Date" required>
            <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
          </FormField>
          <FormField label="Category" required>
            <Select value={category} onChange={e => setCategory(e.target.value)}>
              <option value="">Select category...</option>
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </Select>
          </FormField>
          <FormField label="Description" required className="col-span-2">
            <Input value={description} onChange={e => setDescription(e.target.value)} placeholder="What was this expense for?" />
          </FormField>
          <FormField label="Project">
            <Select value={projectId} onChange={e => setProjectId(e.target.value)}>
              <option value="">Not project-specific</option>
              {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </FormField>
          <FormField label="Supplier">
            <Select value={supplierId} onChange={e => setSupplierId(e.target.value)}>
              <option value="">No supplier</option>
              {clients.map(c => <option key={c.id} value={c.id}>{c.company}</option>)}
            </Select>
          </FormField>
          <FormField label="Amount (ex GST)" required>
            <Input type="number" value={amount || ''} onChange={e => setAmount(parseFloat(e.target.value)||0)} placeholder="0.00" step={0.01} />
          </FormField>
          <FormField label="GST">
            <Select value={gstRate} onChange={e => setGstRate(parseFloat(e.target.value))}>
              <option value="0.10">10% GST claimable</option>
              <option value="0">GST-free / No GST</option>
            </Select>
          </FormField>
          <FormField label="GST Amount">
            <Input value={formatCurrency(gstAmount, 2)} readOnly className="bg-slate-50" />
          </FormField>
          <FormField label="Total (inc GST)">
            <Input value={formatCurrency(totalIncGst, 2)} readOnly className="bg-slate-50 font-bold" />
          </FormField>
          <FormField label="Receipt / Reference">
            <Input value={receiptRef} onChange={e => setReceiptRef(e.target.value)} placeholder="Receipt number or ref" />
          </FormField>
          <FormField label="Notes" className="col-span-2">
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Additional notes..." />
          </FormField>
        </FormGrid>
      </FormSection>
      <div className="flex gap-3 pb-8">
        <button onClick={() => router.back()} className="border border-slate-200 text-slate-600 px-5 py-2.5 rounded-lg font-bold text-sm hover:bg-slate-50">Cancel</button>
        <button onClick={handleSave} disabled={saving}
          className="bg-[#1e5f99] hover:bg-[#2878c4] text-white px-6 py-2.5 rounded-lg font-bold text-sm disabled:opacity-50">
          {saving ? 'Saving...' : 'Save Expense'}
        </button>
      </div>
    </div>
  )
}
