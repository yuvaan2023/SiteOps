import { createServerSupabaseClient } from '@/lib/supabase/client'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate } from '@/lib/utils'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { QuoteActions } from './quote-actions'

export default async function QuoteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()

  const [{ data: quote }, { data: org }] = await Promise.all([
    supabase.from('quotes')
      .select('*, client:clients(*), project:projects(name), items:quote_items(*)')
      .eq('id', id).eq('org_id', member?.org_id).single(),
    supabase.from('organisations').select('*').eq('id', member?.org_id).single(),
  ])

  if (!quote) notFound()

  const items = (quote.items || []).sort((a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order)

  return (
    <div className="max-w-4xl space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/quotes" className="text-slate-400 hover:text-slate-600 transition-colors">← Quotes</Link>
          <span className="text-slate-300">/</span>
          <span className="font-mono font-bold text-[#1e5f99]">{quote.number}</span>
          <Badge label={quote.status} />
        </div>
        <QuoteActions quote={quote} org={org} />
      </div>

      {/* Quote document */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden" id="quote-document">
        {/* Header bar */}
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
            <div className="text-[#e07b2e] font-bold text-3xl" style={{ fontFamily: 'var(--font-serif)' }}>{quote.type.toUpperCase()}</div>
            <div className="text-slate-400 font-mono text-sm mt-1">{quote.number}</div>
            <div className="text-slate-400 font-mono text-xs mt-0.5">Date: {formatDate(quote.date)}</div>
            <div className="text-slate-400 font-mono text-xs">Valid: {formatDate(quote.valid_until)}</div>
          </div>
        </div>

        <div className="px-10 py-8">
          {/* To / From */}
          <div className="grid grid-cols-2 gap-8 mb-7">
            <div>
              <div className="text-[9px] font-mono text-slate-400 uppercase tracking-widest mb-2">Quote To</div>
              <div className="font-bold text-slate-900">{quote.client?.company}</div>
              <div className="text-slate-500 text-sm font-mono leading-relaxed mt-1">
                {quote.contact_name && <>{quote.contact_name}<br /></>}
                {quote.client?.address && <>{quote.client.address}<br /></>}
                {quote.client?.email}
              </div>
            </div>
            <div>
              <div className="text-[9px] font-mono text-slate-400 uppercase tracking-widest mb-2">Project Location</div>
              <div className="font-bold text-slate-900">{quote.location || '—'}</div>
              <div className="text-slate-500 text-sm font-mono mt-1">
                Payment: {quote.payment_terms}
                {quote.client?.abn && <><br />Client ABN: {quote.client.abn}</>}
              </div>
            </div>
          </div>

          {/* Subject */}
          <div className="bg-slate-50 border-l-4 border-[#e07b2e] px-5 py-3 rounded-r-lg mb-6">
            <div className="text-[9px] font-mono text-slate-400 uppercase tracking-widest mb-1">Scope of Work</div>
            <div className="font-bold text-slate-900">{quote.subject}</div>
          </div>

          {/* Items table */}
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

          {/* Totals */}
          <div className="flex justify-end mb-6">
            <div className="w-72 space-y-2">
              <div className="flex justify-between text-sm font-mono text-slate-600">
                <span>Subtotal (ex GST)</span><span className="font-bold">{formatCurrency(quote.subtotal, 2)}</span>
              </div>
              <div className="flex justify-between text-sm font-mono text-slate-600">
                <span>GST ({Math.round(quote.gst_rate * 100)}%)</span><span className="font-bold">{formatCurrency(quote.gst_amount, 2)}</span>
              </div>
              <div className="flex justify-between border-t-2 border-[#0d1b2a] pt-2" style={{ fontFamily: 'var(--font-serif)' }}>
                <span className="text-lg font-bold">TOTAL</span>
                <span className="text-2xl font-bold">{formatCurrency(quote.total, 2)}</span>
              </div>
            </div>
          </div>

          {/* Inclusions / Exclusions */}
          {(quote.inclusions || quote.exclusions) && (
            <div className="grid grid-cols-2 gap-6 mb-5 text-sm">
              {quote.inclusions && (
                <div>
                  <div className="font-bold text-slate-900 mb-1">Inclusions</div>
                  <div className="text-slate-600 font-mono text-xs whitespace-pre-line">{quote.inclusions}</div>
                </div>
              )}
              {quote.exclusions && (
                <div>
                  <div className="font-bold text-slate-900 mb-1">Exclusions</div>
                  <div className="text-slate-600 font-mono text-xs whitespace-pre-line">{quote.exclusions}</div>
                </div>
              )}
            </div>
          )}

          {quote.notes && (
            <div className="mb-5">
              <div className="font-bold text-slate-900 mb-1 text-sm">Notes</div>
              <div className="text-slate-600 font-mono text-xs whitespace-pre-line">{quote.notes}</div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 border-t border-slate-200 px-10 py-4">
          <div className="grid grid-cols-3 gap-6 text-xs font-mono text-slate-500">
            <div><span className="font-bold text-slate-700">Prepared by</span><br />{org?.name}</div>
            <div><span className="font-bold text-slate-700">Valid for</span><br />{org?.quote_validity_days || 30} days from issue</div>
            <div><span className="font-bold text-slate-700">Acceptance</span><br />Reply by email or sign and return</div>
          </div>
        </div>
      </div>
    </div>
  )
}
