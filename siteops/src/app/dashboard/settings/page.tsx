import { createServerSupabaseClient } from '@/lib/supabase/client'
import { SettingsForm } from './settings-form'

export default async function SettingsPage() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
  const { data: org } = await supabase.from('organisations').select('*').eq('id', member?.org_id).single()

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-serif)' }}>Settings</h1>
        <p className="text-sm text-slate-500 font-mono mt-0.5">Your details appear on all quotes, invoices, and emails</p>
      </div>
      <SettingsForm org={org} />
    </div>
  )
}
