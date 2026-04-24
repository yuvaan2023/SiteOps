'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export default function SignupPage() {
  const [step, setStep] = useState<'account' | 'company'>('account')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [abn, setAbn] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    if (step === 'account') { setStep('company'); return }

    setLoading(true); setError('')
    try {
      // 1. Create auth user
      const { data: authData, error: authError } = await supabase.auth.signUp({ email, password })
      if (authError) throw authError
      if (!authData.user) throw new Error('Signup failed')

      // 2. Create organisation
      const { data: org, error: orgError } = await supabase
        .from('organisations')
        .insert({ name: companyName, abn, phone })
        .select().single()
      if (orgError) throw orgError

      // 3. Add user as owner
      const { error: memberError } = await supabase
        .from('org_members')
        .insert({ org_id: org.id, user_id: authData.user.id, role: 'owner' })
      if (memberError) throw memberError

      router.push('/dashboard')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Signup failed')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#0d1b2a] flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="text-white mb-2" style={{ fontFamily: 'var(--font-serif)', fontSize: '2rem' }}>SiteOps</div>
          <p className="text-slate-400 text-sm font-mono">Start your 14-day free trial</p>
        </div>
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          {/* Step indicator */}
          <div className="flex items-center gap-3 mb-7">
            {['Account', 'Company'].map((s, i) => (
              <div key={s} className="flex items-center gap-2">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  (step === 'account' && i === 0) || (step === 'company' && i === 1)
                    ? 'bg-[#1e5f99] text-white'
                    : i === 0 && step === 'company' ? 'bg-green-500 text-white' : 'bg-slate-100 text-slate-400'
                }`}>{i === 0 && step === 'company' ? '✓' : i + 1}</div>
                <span className="text-xs font-mono text-slate-500">{s}</span>
                {i === 0 && <span className="text-slate-200 mx-1">→</span>}
              </div>
            ))}
          </div>

          <form onSubmit={handleSignup} className="space-y-5">
            {step === 'account' ? (
              <>
                <div>
                  <label className="block text-xs font-mono font-medium text-slate-500 uppercase tracking-widest mb-1.5">Email</label>
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} required
                    className="w-full border border-slate-200 rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#1e5f99]"
                    placeholder="you@company.com.au" />
                </div>
                <div>
                  <label className="block text-xs font-mono font-medium text-slate-500 uppercase tracking-widest mb-1.5">Password</label>
                  <input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={8}
                    className="w-full border border-slate-200 rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#1e5f99]"
                    placeholder="Min. 8 characters" />
                </div>
                <button type="submit" className="w-full bg-[#1e5f99] hover:bg-[#2878c4] text-white py-3 rounded-lg font-bold text-sm">
                  Continue →
                </button>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-mono font-medium text-slate-500 uppercase tracking-widest mb-1.5">Company Name *</label>
                  <input type="text" value={companyName} onChange={e => setCompanyName(e.target.value)} required
                    className="w-full border border-slate-200 rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#1e5f99]"
                    placeholder="Roshan Electrical Pty Ltd" />
                </div>
                <div>
                  <label className="block text-xs font-mono font-medium text-slate-500 uppercase tracking-widest mb-1.5">ABN</label>
                  <input type="text" value={abn} onChange={e => setAbn(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#1e5f99]"
                    placeholder="XX XXX XXX XXX" />
                </div>
                <div>
                  <label className="block text-xs font-mono font-medium text-slate-500 uppercase tracking-widest mb-1.5">Phone</label>
                  <input type="tel" value={phone} onChange={e => setPhone(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#1e5f99]"
                    placeholder="04XX XXX XXX" />
                </div>
                {error && <div className="bg-red-50 text-red-700 text-sm px-4 py-3 rounded-lg font-mono">{error}</div>}
                <div className="flex gap-3">
                  <button type="button" onClick={() => setStep('account')}
                    className="flex-1 border border-slate-200 text-slate-600 py-3 rounded-lg font-bold text-sm hover:bg-slate-50">
                    ← Back
                  </button>
                  <button type="submit" disabled={loading}
                    className="flex-1 bg-[#e07b2e] hover:bg-[#f5a053] text-white py-3 rounded-lg font-bold text-sm disabled:opacity-50">
                    {loading ? 'Creating...' : 'Create account'}
                  </button>
                </div>
              </>
            )}
          </form>
          <p className="text-center text-slate-400 text-xs font-mono mt-5">
            Already have an account? <Link href="/auth/login" className="text-[#1e5f99] hover:underline">Sign in</Link>
          </p>
        </div>
        <p className="text-center text-slate-600 text-xs font-mono mt-4">
          No credit card · 14-day free trial · Cancel anytime
        </p>
      </div>
    </div>
  )
}
