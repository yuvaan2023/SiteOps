import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { sendInvoiceEmail } from '@/lib/email'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

export async function POST(req: NextRequest) {
  try {
    const { invoiceId } = await req.json()
    const { data: inv } = await supabase.from('invoices')
      .select('*, client:clients(*), org:organisations(*)')
      .eq('id', invoiceId).single()
    if (!inv) return NextResponse.json({ error: 'Invoice not found' }, { status: 404 })
    if (!inv.client?.email) return NextResponse.json({ error: 'No client email' }, { status: 400 })

    await sendInvoiceEmail({
      to: inv.client.email,
      toName: inv.contact_name || inv.client.contact_name || inv.client.company,
      fromCompany: inv.org?.name || 'SiteOps',
      invoiceNumber: inv.number,
      description: inv.description,
      total: inv.total,
      dueDate: inv.due_date,
      bankName: inv.bank_name || inv.org?.bank_name,
      bankBsb: inv.bank_bsb || inv.org?.bank_bsb,
      bankAccount: inv.bank_account || inv.org?.bank_account,
      paymentTerms: inv.payment_terms,
    })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Invoice email error:', err)
    return NextResponse.json({ error: 'Failed to send' }, { status: 500 })
  }
}
