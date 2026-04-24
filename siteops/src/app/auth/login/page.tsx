'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true); setError('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) { setError(error.message); setLoading(false) }
    else router.push('/dashboard')
  }

  return (
    <div className="min-h-screen bg-[#0d1b2a] flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="text-white mb-2" style={{ fontFamily: 'var(--font-serif)', fontSize: '2rem' }}>SiteOps</div>
          <p className="text-slate-400 text-sm font-mono">Sign in to your account</p>
        </div>
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-xs font-mono font-medium text-slate-500 uppercase tracking-widest mb-1.5">Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required
                className="w-full border border-slate-200 rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#1e5f99] focus:ring-2 focus:ring-[#1e5f99]/10"
                placeholder="you@company.com.au" />
            </div>
            <div>
              <label className="block text-xs font-mono font-medium text-slate-500 uppercase tracking-widest mb-1.5">Password</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} required
                className="w-full border border-slate-200 rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#1e5f99] focus:ring-2 focus:ring-[#1e5f99]/10"
                placeholder="••••••••" />
            </div>
            {error && <div className="bg-red-50 text-red-700 text-sm px-4 py-3 rounded-lg font-mono">{error}</div>}
            <button type="submit" disabled={loading}
              className="w-full bg-[#1e5f99] hover:bg-[#2878c4] text-white py-3 rounded-lg font-bold text-sm transition-colors disabled:opacity-50">
              {loading ? 'Signing in...' : 'Sign in →'}
            </button>
          </form>
          <div className="mt-5 flex items-center justify-between">
            <Link href="/auth/forgot-password" className="text-[#1e5f99] hover:underline font-mono text-xs">Forgot password?</Link>
            <Link href="/auth/signup" className="text-slate-500 hover:text-[#1e5f99] font-mono text-xs">No account? Sign up</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
