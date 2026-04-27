'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { FormField, FormSection, FormGrid, Input, Select, Textarea } from '@/components/forms/fields'
import { formatCurrency, todayISO } from '@/lib/utils'

export default function NewTimesheetPage() {
  const router = useRouter()
  const supabase = createClient()
  const [saving, setSaving] = useState(false)
  const [orgId, setOrgId] = useState('')
  const [projects, setProjects] = useState<{id:string;name:string}[]>([])
  const [date, setDate] = useState(todayISO())
  const [worker, setWorker] = useState('')
  const [trade, setTrade] = useState('Electrician')
  const [projectId, setProjectId] = useState('')
  const [hours, setHours] = useState(8)
  const [ot, setOt] = useState(0)
  const [rate, setRate] = useState(65)
  const [otMult, setOtMult] = useState(1.5)
  const [billable, setBillable] = useState(true)
  const [approver, setApprover] = useState('')
  const [notes, setNotes] = useState('')

  const totalCost = (hours * rate) + (ot * rate * otMult)

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
      if (!member?.org_id) return
      setOrgId(member.org_id)
      const { data: pjs } = await supabase.from('projects').select('id,name').eq('org_id', member.org_id)
      setProjects(pjs || [])
    }
    load()
  }, [])

  async function handleSave() {
    if (!worker.trim() || !hours) { alert('Worker and hours required'); return }
    setSaving(true)
    try {
      await supabase.from('timesheets').insert({ org_id: orgId, date, worker_name: worker, trade, project_id: projectId||null, standard_hours: hours, overtime_hours: ot, hourly_rate: rate, ot_multiplier: otMult, total_cost: totalCost, is_billable: billable, approved_by: approver, notes })
      router.push('/dashboard/timesheets')
    } catch { setSaving(false) }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <h1 className="text-2xl font-bold" style={{fontFamily:'var(--font-serif)'}}>Log Hours</h1>
      <FormSection title="Timesheet Entry" icon="⏱️">
        <FormGrid cols={2}>
          <FormField label="Date" required><Input type="date" value={date} onChange={e=>setDate(e.target.value)}/></FormField>
          <FormField label="Worker Name" required><Input value={worker} onChange={e=>setWorker(e.target.value)} placeholder="Full name"/></FormField>
          <FormField label="Trade / Role"><Select value={trade} onChange={e=>setTrade(e.target.value)}><option>Electrician</option><option>Electrical Apprentice</option><option>Civil Labourer</option><option>Supervisor</option><option>Project Manager</option><option>Plant Operator</option><option>Subcontractor</option><option>Other</option></Select></FormField>
          <FormField label="Project"><Select value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">Not project-specific</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</Select></FormField>
          <FormField label="Standard Hours" required><Input type="number" value={hours} min={0} step={0.5} onChange={e=>setHours(parseFloat(e.target.value)||0)}/></FormField>
          <FormField label="Overtime Hours"><Input type="number" value={ot} min={0} step={0.5} onChange={e=>setOt(parseFloat(e.target.value)||0)}/></FormField>
          <FormField label="Hourly Rate ($/hr)" required><Input type="number" value={rate} min={0} onChange={e=>setRate(parseFloat(e.target.value)||0)}/></FormField>
          <FormField label="OT Multiplier"><Select value={otMult} onChange={e=>setOtMult(parseFloat(e.target.value))}><option value="1.5">1.5× (Time & Half)</option><option value="2.0">2.0× (Double Time)</option><option value="2.5">2.5× (Double Time & Half)</option></Select></FormField>
          <FormField label="Total Labour Cost">
            <div className="border border-slate-100 rounded-lg px-4 py-2.5 text-sm bg-slate-50 font-bold text-lg">{formatCurrency(totalCost,2)}</div>
          </FormField>
          <FormField label="Billable?"><Select value={billable?'yes':'no'} onChange={e=>setBillable(e.target.value==='yes')}><option value="yes">Yes — billable to client</option><option value="no">No — overhead / internal</option></Select></FormField>
          <FormField label="Approved By"><Input value={approver} onChange={e=>setApprover(e.target.value)} placeholder="Approver name"/></FormField>
          <FormField label="Notes" className="col-span-2"><Textarea value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Work completed, site, area..."/></FormField>
        </FormGrid>
      </FormSection>
      <div className="flex gap-3 pb-8">
        <button onClick={()=>router.back()} className="border border-slate-200 text-slate-600 px-5 py-2.5 rounded-lg font-bold text-sm">Cancel</button>
        <button onClick={handleSave} disabled={saving} className="bg-[#1e5f99] text-white px-6 py-2.5 rounded-lg font-bold text-sm disabled:opacity-50">{saving?'Saving...':'Save Entry'}</button>
      </div>
    </div>
  )
}
