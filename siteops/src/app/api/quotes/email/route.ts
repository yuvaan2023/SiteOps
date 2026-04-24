import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { sendQuoteEmail } from '@/lib/email'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  try {
    const { quoteId } = await req.json()
    const { data: quote } = await supabase.from('quotes')
      .select('*, client:clients(*), items:quote_items(*), org:organisations(*)')
      .eq('id', quoteId).single()

    if (!quote) return NextResponse.json({ error: 'Quote not found' }, { status: 404 })
    if (!quote.client?.email) return NextResponse.json({ error: 'No client email' }, { status: 400 })

    const items = (quote.items || []).sort((a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order)

    await sendQuoteEmail({
      to: quote.client.email,
      toName: quote.contact_name || quote.client.contact_name || quote.client.company,
      fromCompany: quote.org?.name || 'SiteOps',
      quoteNumber: quote.number,
      subject: quote.subject,
      subtotal: quote.subtotal,
      gst: quote.gst_amount,
      total: quote.total,
      items: items.map((i: { description: string; quantity: number; unit_rate: number }) => ({
        description: i.description, quantity: i.quantity, unit_rate: i.unit_rate,
      })),
      inclusions: quote.inclusions,
      exclusions: quote.exclusions,
      notes: quote.notes,
      paymentTerms: quote.payment_terms,
      validUntil: quote.valid_until,
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Quote email error:', err)
    return NextResponse.json({ error: 'Failed to send email' }, { status: 500 })
  }
}
