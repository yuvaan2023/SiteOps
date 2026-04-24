'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import type { Quote, Organisation } from '@/types'

interface Props { quote: Quote & { client?: { company: string; email?: string; contact_name?: string }; items?: { description: string; quantity: number; unit_rate: number; line_total: number }[] }; org: Organisation | null }

export function QuoteActions({ quote, org }: Props) {
  const supabase = createClient()
  const router = useRouter()
  const [updating, setUpdating] = useState(false)
  const [emailing, setEmailing] = useState(false)
  const [emailSent, setEmailSent] = useState(false)

  async function updateStatus(status: string) {
    setUpdating(true)
    await supabase.from('quotes').update({ status }).eq('id', quote.id)
    router.refresh()
    setUpdating(false)
  }

  async function sendEmail() {
    if (!quote.client?.email) { alert('No email address for this client. Add one in Clients.'); return }
    setEmailing(true)
    try {
      const res = await fetch('/api/quotes/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quoteId: quote.id }),
      })
      if (!res.ok) throw new Error('Email failed')
      await supabase.from('quotes').update({ status: 'Sent' }).eq('id', quote.id)
      setEmailSent(true)
      router.refresh()
    } catch {
      alert('Failed to send email. Check your Resend API key in Settings.')
    } finally {
      setEmailing(false)
    }
  }

  function printQuote() {
    window.print()
  }

  async function createInvoice() {
    router.push(`/dashboard/invoices/new?quoteId=${quote.id}`)
  }

  async function deleteQuote() {
    if (!confirm('Delete this quote? This cannot be undone.')) return
    await supabase.from('quotes').delete().eq('id', quote.id)
    router.push('/dashboard/quotes')
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {emailSent && <span className="text-green-600 text-sm font-mono font-bold">✅ Sent!</span>}
      <button onClick={sendEmail} disabled={emailing}
        className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors disabled:opacity-50 flex items-center gap-1.5">
        {emailing ? '⏳ Sending...' : '📧 Email Quote'}
      </button>
      <button onClick={printQuote}
        className="bg-[#1e5f99] hover:bg-[#2878c4] text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors">
        🖨️ Print / PDF
      </button>
      <button onClick={createInvoice}
        className="bg-[#e07b2e] hover:bg-[#f5a053] text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors">
        🧾 Create Invoice
      </button>
      <div className="relative group">
        <button className="border border-slate-200 text-slate-600 px-4 py-2 rounded-lg text-sm font-bold hover:bg-slate-50 transition-colors">
          Status ▾
        </button>
        <div className="absolute right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-10 hidden group-hover:block min-w-[140px]">
          {['Draft', 'Sent', 'Approved', 'Rejected', 'On Hold'].map(s => (
            <button key={s} onClick={() => updateStatus(s)} disabled={updating}
              className={`w-full text-left px-4 py-2 text-sm hover:bg-slate-50 transition-colors font-mono ${quote.status === s ? 'font-bold text-[#1e5f99]' : 'text-slate-700'}`}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <button onClick={deleteQuote} className="text-red-500 hover:text-red-700 px-3 py-2 text-sm font-bold transition-colors">✕</button>
    </div>
  )
}
