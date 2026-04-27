'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { FormField, FormSection, FormGrid, Input, Select, Textarea } from '@/components/forms/fields'

export default function NewProjectPage() {
  const router = useRouter()
  const supabase = createClient()
  const [saving, setSaving] = useState(false)
  const [orgId, setOrgId] = useState('')
  const [clients, setClients] = useState<{id:string;company:string}[]>([])
  const [name, setName] = useState('')
  const [clientId, setClientId] = useState('')
  const [pm, setPm] = useState('')
  const [status, setStatus] = useState('Not Started')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [contractValue, setContractValue] = useState(0)
  const [description, setDescription] = useState('')

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
      if (!member?.org_id) return
      setOrgId(member.org_id)
      const { data: cls } = await supabase.from('clients').select('id,company').eq('org_id', member.org_id).eq('type','Client')
      setClients(cls || [])
    }
    load()
  }, [])

  async function handleSave() {
    if (!name.trim()) { alert('Project name required'); return }
    setSaving(true)
    try {
      await supabase.from('projects').insert({ org_id: orgId, name, client_id: clientId||null, project_manager: pm, status, start_date: startDate||null, end_date: endDate||null, contract_value: contractValue, description })
      router.push('/dashboard/projects')
    } catch { setSaving(false) }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <h1 className="text-2xl font-bold" style={{fontFamily:'var(--font-serif)'}}>New Project</h1>
      <FormSection title="Project Details" icon="🏗️">
        <FormGrid cols={2}>
          <FormField label="Project Name" required className="col-span-2"><Input value={name} onChange={e=>setName(e.target.value)} placeholder="Project name"/></FormField>
          <FormField label="Client"><Select value={clientId} onChange={e=>setClientId(e.target.value)}><option value="">No client</option>{clients.map(c=><option key={c.id} value={c.id}>{c.company}</option>)}</Select></FormField>
          <FormField label="Project Manager"><Input value={pm} onChange={e=>setPm(e.target.value)} placeholder="PM name"/></FormField>
          <FormField label="Status"><Select value={status} onChange={e=>setStatus(e.target.value)}><option>Not Started</option><option>In Progress</option><option>At Risk</option><option>Complete</option><option>On Hold</option></Select></FormField>
          <FormField label="Contract Value ($)"><Input type="number" value={contractValue||''} onChange={e=>setContractValue(parseFloat(e.target.value)||0)} placeholder="0.00"/></FormField>
          <FormField label="Start Date"><Input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)}/></FormField>
          <FormField label="End Date"><Input type="date" value={endDate} onChange={e=>setEndDate(e.target.value)}/></FormField>
          <FormField label="Description" className="col-span-2"><Textarea value={description} onChange={e=>setDescription(e.target.value)} placeholder="Project scope..."/></FormField>
        </FormGrid>
      </FormSection>
      <div className="flex gap-3 pb-8">
        <button onClick={()=>router.back()} className="border border-slate-200 text-slate-600 px-5 py-2.5 rounded-lg font-bold text-sm">Cancel</button>
        <button onClick={handleSave} disabled={saving} className="bg-[#1e5f99] text-white px-6 py-2.5 rounded-lg font-bold text-sm disabled:opacity-50">{saving?'Saving...':'Save Project'}</button>
      </div>
    </div>
  )
}
