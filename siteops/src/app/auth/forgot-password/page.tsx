'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  async function handleReset(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/confirm?type=recovery`,
    })
    setSent(true)
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-[#0d1b2a] flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="text-white mb-2" style={{ fontFamily: 'var(--font-serif)', fontSize: '2rem' }}>SiteOps</div>
        </div>
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          {sent ? (
            <div className="text-center">
              <div className="text-4xl mb-4">📧</div>
              <h2 className="font-bold text-lg mb-2">Check your email</h2>
              <p className="text-slate-500 text-sm font-mono mb-5">We&apos;ve sent a password reset link to <strong>{email}</strong></p>
              <Link href="/auth/login" className="text-[#1e5f99] hover:underline text-sm font-mono">Back to login</Link>
            </div>
          ) : (
            <>
              <h2 className="font-bold text-lg mb-1">Reset your password</h2>
              <p className="text-slate-500 text-sm font-mono mb-6">Enter your email and we&apos;ll send a reset link.</p>
              <form onSubmit={handleReset} className="space-y-5">
                <div>
                  <label className="block text-xs font-mono font-medium text-slate-500 uppercase tracking-widest mb-1.5">Email</label>
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} required
                    className="w-full border border-slate-200 rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#1e5f99]"
                    placeholder="you@company.com.au" />
                </div>
                <button type="submit" disabled={loading}
                  className="w-full bg-[#1e5f99] text-white py-3 rounded-lg font-bold text-sm disabled:opacity-50">
                  {loading ? 'Sending...' : 'Send reset link'}
                </button>
              </form>
              <p className="text-center mt-4"><Link href="/auth/login" className="text-slate-400 hover:text-[#1e5f99] text-xs font-mono">← Back to login</Link></p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
