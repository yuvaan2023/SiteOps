'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import type { Invoice, Organisation } from '@/types'

interface Props { invoice: Invoice & { client?: { company: string; email?: string } }; org: Organisation | null }

export function InvoiceActions({ invoice, org }: Props) {
  const supabase = createClient()
  const router = useRouter()
  const [emailing, setEmailing] = useState(false)
  const [emailSent, setEmailSent] = useState(false)
  const [updating, setUpdating] = useState(false)

  async function updateStatus(status: string) {
    setUpdating(true)
    const updates: Record<string, unknown> = { status }
    if (status === 'Paid') updates.paid_at = new Date().toISOString()
    await supabase.from('invoices').update(updates).eq('id', invoice.id)
    router.refresh()
    setUpdating(false)
  }

  async function sendEmail() {
    if (!invoice.client?.email) { alert('No email address on file for this client.'); return }
    setEmailing(true)
    try {
      const res = await fetch('/api/invoices/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceId: invoice.id }),
      })
      if (!res.ok) throw new Error('Email failed')
      await supabase.from('invoices').update({ status: 'Sent' }).eq('id', invoice.id)
      setEmailSent(true)
      router.refresh()
    } catch {
      alert('Failed to send email. Check your Resend API key in Settings.')
    } finally {
      setEmailing(false)
    }
  }

  async function deleteInvoice() {
    if (!confirm('Delete this invoice?')) return
    await supabase.from('invoices').delete().eq('id', invoice.id)
    router.push('/dashboard/invoices')
  }

  return (
    <div className="flex items-center gap-2">
      {emailSent && <span className="text-green-600 text-sm font-mono font-bold">✅ Sent!</span>}
      <button onClick={sendEmail} disabled={emailing}
        className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-bold disabled:opacity-50">
        {emailing ? '⏳...' : '📧 Email Invoice'}
      </button>
      <button onClick={() => window.print()}
        className="bg-[#1e5f99] hover:bg-[#2878c4] text-white px-4 py-2 rounded-lg text-sm font-bold">
        🖨️ Print / PDF
      </button>
      {invoice.status !== 'Paid' && (
        <button onClick={() => updateStatus('Paid')} disabled={updating}
          className="bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-lg text-sm font-bold disabled:opacity-50">
          ✅ Mark Paid
        </button>
      )}
      <div className="relative group">
        <button className="border border-slate-200 text-slate-600 px-4 py-2 rounded-lg text-sm font-bold hover:bg-slate-50">Status ▾</button>
        <div className="absolute right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-10 hidden group-hover:block min-w-[140px]">
          {['Draft', 'Sent', 'Paid', 'Overdue', 'Disputed'].map(s => (
            <button key={s} onClick={() => updateStatus(s)}
              className={`w-full text-left px-4 py-2 text-sm hover:bg-slate-50 font-mono ${invoice.status === s ? 'font-bold text-[#1e5f99]' : 'text-slate-700'}`}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <button onClick={deleteInvoice} className="text-red-500 hover:text-red-700 px-3 py-2 text-sm font-bold">✕</button>
    </div>
  )
}
