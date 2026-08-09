import { createServerSupabaseClient } from '@/lib/supabase/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { User } from '@supabase/supabase-js'

export interface PCPCaller {
  supabase: SupabaseClient
  user: User
  orgId: string
}

/**
 * Resolves the authenticated caller and their organisation. Every PCP route
 * goes through this — Server Functions and Route Handlers are both reachable
 * by direct POST, so authorisation is checked per request rather than assumed
 * from the dashboard layout.
 */
export async function resolveCaller(): Promise<PCPCaller | null> {
  const supabase = await createServerSupabaseClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data: member } = await supabase
    .from('org_members')
    .select('org_id')
    .eq('user_id', user.id)
    .single()

  if (!member?.org_id) return null

  return { supabase, user, orgId: member.org_id }
}
