'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { FormField, FormSection, FormGrid, Input, Select, Textarea } from '@/components/forms/fields'

export default function NewClientPage() {
  const router = useRouter()
  const supabase = createClient()
  const [saving, setSaving] = useState(false)
  const [orgId, setOrgId] = useState('')
  const [company, setCompany] = useState('')
  const [contactName, setContactName] = useState('')
  const [role, setRole] = useState('')
  const [type, setType] = useState('Client')
  const [status, setStatus] = useState('Warm')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [abn, setAbn] = useState('')
  const [paymentTerms, setPaymentTerms] = useState('30 days')
  const [address, setAddress] = useState('')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
      if (member?.org_id) setOrgId(member.org_id)
    }
    load()
  }, [])

  async function handleSave() {
    if (!company.trim()) { alert('Company name required'); return }
    setSaving(true)
    try {
      await supabase.from('clients').insert({ org_id: orgId, company, contact_name: contactName, role, type, status, phone, email, abn, payment_terms: paymentTerms, address, notes })
      router.push('/dashboard/clients')
    } catch (err) { alert('Save failed'); setSaving(false) }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <h1 className="text-2xl font-bold" style={{fontFamily:'var(--font-serif)'}}>Add Client</h1>
      <FormSection title="Client Details" icon="👥">
        <FormGrid cols={2}>
          <FormField label="Company Name" required className="col-span-2"><Input value={company} onChange={e=>setCompany(e.target.value)} placeholder="Company Pty Ltd"/></FormField>
          <FormField label="Contact Name"><Input value={contactName} onChange={e=>setContactName(e.target.value)} placeholder="Primary contact"/></FormField>
          <FormField label="Role / Title"><Input value={role} onChange={e=>setRole(e.target.value)} placeholder="e.g. Project Director"/></FormField>
          <FormField label="Type" required><Select value={type} onChange={e=>setType(e.target.value)}><option>Client</option><option>Subcontractor</option><option>Supplier</option><option>Consultant</option><option>Other</option></Select></FormField>
          <FormField label="Relationship Status"><Select value={status} onChange={e=>setStatus(e.target.value)}><option>Hot</option><option>Warm</option><option>Cold</option><option>New</option><option>Inactive</option></Select></FormField>
          <FormField label="Phone"><Input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="04XX XXX XXX"/></FormField>
          <FormField label="Email"><Input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="contact@company.com.au"/></FormField>
          <FormField label="ABN"><Input value={abn} onChange={e=>setAbn(e.target.value)} placeholder="XX XXX XXX XXX"/></FormField>
          <FormField label="Payment Terms"><Select value={paymentTerms} onChange={e=>setPaymentTerms(e.target.value)}><option>14 days</option><option>30 days</option><option>45 days</option><option>60 days</option><option>COD</option></Select></FormField>
          <FormField label="Address" className="col-span-2"><Input value={address} onChange={e=>setAddress(e.target.value)} placeholder="Street, Suburb, State, Postcode"/></FormField>
          <FormField label="Notes" className="col-span-2"><Textarea value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Key notes, preferences, history..."/></FormField>
        </FormGrid>
      </FormSection>
      <div className="flex gap-3 pb-8">
        <button onClick={()=>router.back()} className="border border-slate-200 text-slate-600 px-5 py-2.5 rounded-lg font-bold text-sm hover:bg-slate-50">Cancel</button>
        <button onClick={handleSave} disabled={saving} className="bg-[#1e5f99] text-white px-6 py-2.5 rounded-lg font-bold text-sm disabled:opacity-50">{saving?'Saving...':'Save Client'}</button>
      </div>
    </div>
  )
}
