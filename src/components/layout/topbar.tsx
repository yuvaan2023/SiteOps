'use client'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import type { Organisation } from '@/types'
import type { User } from '@supabase/supabase-js'

interface Props { user: User; org: Organisation | null }

export function TopBar({ user, org }: Props) {
  const router = useRouter()
  const supabase = createClient()

  async function signOut() {
    await supabase.auth.signOut()
    router.push('/auth/login')
  }

  return (
    <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-6 flex-shrink-0">
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-slate-700">{org?.name}</span>
        {org?.subscription_tier === 'trial' && (
          <span className="bg-[#fef3e8] text-[#e07b2e] text-[10px] font-mono font-bold px-2 py-0.5 rounded-full">TRIAL</span>
        )}
        {org?.subscription_tier === 'pro' && (
          <span className="bg-[#e8f0fb] text-[#1e5f99] text-[10px] font-mono font-bold px-2 py-0.5 rounded-full">PRO</span>
        )}
      </div>
      <div className="flex items-center gap-3">
        <span className="text-xs font-mono text-slate-400">{user.email}</span>
        <button onClick={signOut}
          className="text-xs text-slate-500 hover:text-slate-900 font-mono border border-slate-200 px-3 py-1.5 rounded-lg hover:bg-slate-50 transition-colors">
          Sign out
        </button>
      </div>
    </header>
  )
}
