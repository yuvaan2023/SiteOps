import { createServerSupabaseClient } from '@/lib/supabase/server'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate } from '@/lib/utils'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { InvoiceActions } from './invoice-actions'

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()

  const [{ data: invoice }, { data: org }] = await Promise.all([
    supabase.from('invoices').select('*, client:clients(*), project:projects(name), items:invoice_items(*)').eq('id', id).eq('org_id', member?.org_id).single(),
    supabase.from('organisations').select('*').eq('id', member?.org_id).single(),
  ])

  if (!invoice) notFound()
  const items = (invoice.items || []).sort((a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order)

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/invoices" className="text-slate-400 hover:text-slate-600">← Invoices</Link>
          <span className="text-slate-300">/</span>
          <span className="font-mono font-bold text-[#1e5f99]">{invoice.number}</span>
          <Badge label={invoice.status} />
        </div>
        <InvoiceActions invoice={invoice} org={org} />
      </div>

      {/* Invoice document */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden" id="invoice-document">
        <div className="bg-[#0d1b2a] px-10 py-8 flex justify-between items-start">
          <div>
            <div className="text-white font-bold text-xl mb-1">{org?.name}</div>
            <div className="text-slate-400 text-xs font-mono leading-relaxed">
              {org?.abn && <>ABN: {org.abn}<br /></>}
              {org?.address && <>{org.address}<br /></>}
              {org?.phone} {org?.phone && org?.email && '·'} {org?.email}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[#e07b2e] font-bold text-3xl" style={{ fontFamily: 'var(--font-serif)' }}>INVOICE</div>
            <div className="text-slate-400 font-mono text-sm mt-1">{invoice.number}</div>
            <div className="text-slate-400 font-mono text-xs mt-0.5">Issue: {formatDate(invoice.issue_date)}</div>
            <div className="text-slate-400 font-mono text-xs">Due: {formatDate(invoice.due_date)}</div>
          </div>
        </div>

        <div className="px-10 py-8">
          <div className="grid grid-cols-2 gap-8 mb-7">
            <div>
              <div className="text-[9px] font-mono text-slate-400 uppercase tracking-widest mb-2">Invoice To</div>
              <div className="font-bold text-slate-900">{invoice.client?.company}</div>
              <div className="text-slate-500 text-sm font-mono leading-relaxed mt-1">
                {invoice.contact_name && <>{invoice.contact_name}<br /></>}
                {invoice.client?.address && <>{invoice.client.address}<br /></>}
                {invoice.client?.email}
              </div>
            </div>
            <div>
              <div className="text-[9px] font-mono text-slate-400 uppercase tracking-widest mb-2">Payment To</div>
              <div className="font-bold text-slate-900">{invoice.bank_name || org?.name}</div>
              <div className="text-slate-500 text-sm font-mono leading-relaxed mt-1">
                {invoice.bank_bsb && <>BSB: {invoice.bank_bsb}<br /></>}
                {invoice.bank_account && <>Account: {invoice.bank_account}<br /></>}
                Ref: {invoice.number}<br />
                Terms: {invoice.payment_terms}
              </div>
            </div>
          </div>

          <div className="bg-slate-50 border-l-4 border-[#e07b2e] px-5 py-3 rounded-r-lg mb-6">
            <div className="text-[9px] font-mono text-slate-400 uppercase tracking-widest mb-1">Description of Services</div>
            <div className="font-bold text-slate-900">{invoice.description}</div>
          </div>

          <table className="w-full mb-6">
            <thead className="bg-[#0d1b2a] text-white">
              <tr>
                <th className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-widest w-1/2">Description</th>
                <th className="px-4 py-3 text-center text-[10px] font-mono uppercase tracking-widest w-20">Qty</th>
                <th className="px-4 py-3 text-right text-[10px] font-mono uppercase tracking-widest">Unit Rate</th>
                <th className="px-4 py-3 text-right text-[10px] font-mono uppercase tracking-widest">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item: { id: string; description: string; quantity: number; unit_rate: number; line_total: number }) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-sm">{item.description}</td>
                  <td className="px-4 py-3 text-sm font-mono text-center">{item.quantity}</td>
                  <td className="px-4 py-3 text-sm font-mono text-right">{formatCurrency(item.unit_rate, 2)}</td>
                  <td className="px-4 py-3 text-sm font-mono font-bold text-right">{formatCurrency(item.line_total, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-end mb-6">
            <div className="w-72 space-y-2">
              <div className="flex justify-between text-sm font-mono text-slate-600">
                <span>Subtotal (ex GST)</span><span className="font-bold">{formatCurrency(invoice.subtotal, 2)}</span>
              </div>
              <div className="flex justify-between text-sm font-mono text-slate-600">
                <span>GST ({Math.round(invoice.gst_rate * 100)}%)</span><span className="font-bold">{formatCurrency(invoice.gst_amount, 2)}</span>
              </div>
              <div className="flex justify-between border-t-2 border-[#0d1b2a] pt-2" style={{ fontFamily: 'var(--font-serif)' }}>
                <span className="text-lg font-bold">AMOUNT DUE</span>
                <span className="text-2xl font-bold">{formatCurrency(invoice.total, 2)}</span>
              </div>
            </div>
          </div>

          {invoice.notes && <div className="text-xs font-mono text-slate-500 mb-4 whitespace-pre-line">{invoice.notes}</div>}
        </div>

        <div className="bg-slate-50 border-t border-slate-200 px-10 py-4">
          <div className="grid grid-cols-3 gap-6 text-xs font-mono text-slate-500">
            <div><span className="font-bold text-slate-700">Due Date</span><br />{formatDate(invoice.due_date)}</div>
            <div><span className="font-bold text-slate-700">Reference</span><br />{invoice.number}</div>
            <div><span className="font-bold text-slate-700">Enquiries</span><br />{org?.email}</div>
          </div>
        </div>
      </div>
    </div>
  )
}
