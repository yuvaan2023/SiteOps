import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import crypto from 'crypto'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

function verifySignature(payload: string, signature: string): boolean {
  const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET!
  const hash = crypto.createHmac('sha256', secret).update(payload).digest('hex')
  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(signature))
}

const TIER_MAP: Record<string, string> = {
  [process.env.NEXT_PUBLIC_LEMONSQUEEZY_STARTER_VARIANT_ID || '']: 'starter',
  [process.env.NEXT_PUBLIC_LEMONSQUEEZY_PRO_VARIANT_ID || '']: 'pro',
}

async function getOrgIdByEmail(email: string): Promise<string | null> {
  const { data } = await supabase.auth.admin.listUsers()
  const user = data?.users?.find(u => u.email === email)
  if (!user) return null
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user.id).single()
  return member?.org_id || null
}

export async function POST(req: NextRequest) {
  const body = await req.text()
  const signature = req.headers.get('x-signature') || ''
  if (!verifySignature(body, signature)) return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })

  const { meta, data } = JSON.parse(body)
  const eventName: string = meta.event_name
  const customerId: string = data.attributes.customer_id?.toString()
  const subscriptionId: string = data.id?.toString()
  const variantId: string = data.attributes.variant_id?.toString()
  const status: string = data.attributes.status
  const userEmail: string = data.attributes.user_email

  try {
    if (['subscription_created', 'subscription_updated', 'subscription_resumed'].includes(eventName)) {
      const orgId = await getOrgIdByEmail(userEmail)
      if (orgId) {
        await supabase.from('organisations').update({
          subscription_tier: TIER_MAP[variantId] || 'starter',
          subscription_status: status,
          lemon_squeezy_customer_id: customerId,
          lemon_squeezy_subscription_id: subscriptionId,
        }).eq('id', orgId)
      }
    }
    if (['subscription_cancelled', 'subscription_expired'].includes(eventName)) {
      const orgId = await getOrgIdByEmail(userEmail)
      if (orgId) await supabase.from('organisations').update({ subscription_tier: 'trial', subscription_status: 'cancelled' }).eq('id', orgId)
    }
    return NextResponse.json({ received: true })
  } catch (err) {
    console.error('Webhook error:', err)
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 })
  }
}
