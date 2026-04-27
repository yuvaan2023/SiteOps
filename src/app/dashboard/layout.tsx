import { createServerSupabaseClient } from '@/lib/supabase/client'
import { redirect } from 'next/navigation'
import { SidebarNav } from '@/components/layout/sidebar-nav'
import { TopBar } from '@/components/layout/topbar'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: org } = await supabase
    .from('organisations')
    .select('*')
    .eq('id', (await supabase.from('org_members').select('org_id').eq('user_id', user.id).single()).data?.org_id)
    .single()

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      <SidebarNav org={org} />
      <div className="flex-1 flex flex-col min-w-0 ml-60">
        <TopBar user={user} org={org} />
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}
