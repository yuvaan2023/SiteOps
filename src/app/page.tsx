import Link from 'next/link'

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#0d1b2a] text-white">
      <nav className="flex items-center justify-between px-8 py-5 border-b border-white/10">
        <div className="font-serif text-2xl">SiteOps</div>
        <div className="flex items-center gap-4">
          <Link href="/auth/login" className="text-sm text-slate-300 hover:text-white">Sign in</Link>
          <Link href="/auth/signup" className="bg-[#e07b2e] hover:bg-[#f5a053] text-white px-5 py-2 rounded-lg text-sm font-bold">Start free trial</Link>
        </div>
      </nav>
      <section className="max-w-5xl mx-auto px-8 pt-24 pb-20 text-center">
        <div className="inline-flex items-center gap-2 bg-white/10 text-[#f5a053] px-4 py-1.5 rounded-full text-xs font-mono font-bold tracking-widest mb-8">
          BUILT FOR AUSTRALIAN TRADE CONTRACTORS
        </div>
        <h1 className="text-6xl md:text-7xl leading-tight mb-6" style={{fontFamily:'var(--font-serif)'}}>
          Stop losing money<br /><span className="text-[#e07b2e] italic">on your paperwork.</span>
        </h1>
        <p className="text-xl text-slate-300 max-w-2xl mx-auto mb-10 leading-relaxed">
          SiteOps is the complete business system for electrical, civil, and infrastructure contractors.
          Quotes, invoices, CRM, P&amp;L, BAS — all in one place.
        </p>
        <div className="flex items-center justify-center gap-4 flex-wrap">
          <Link href="/auth/signup" className="bg-[#e07b2e] hover:bg-[#f5a053] text-white px-8 py-4 rounded-xl text-base font-bold shadow-lg">Start 14-day free trial →</Link>
          <Link href="#features" className="border border-white/20 text-white px-8 py-4 rounded-xl text-base font-bold hover:bg-white/10">See features</Link>
        </div>
        <p className="text-slate-500 text-sm mt-5 font-mono">No credit card required. Cancel anytime.</p>
      </section>
      <section className="border-y border-white/10 py-12">
        <div className="max-w-4xl mx-auto px-8 grid grid-cols-3 gap-8 text-center">
          {[['$20k+','Average missed variations recovered in Year 1'],['5hrs/week','Saved on admin per contractor per week'],['14 days','Free trial — no card, no commitment']].map(([v,l]) => (
            <div key={l}><div className="text-4xl text-[#e07b2e] mb-2" style={{fontFamily:'var(--font-serif)'}}>{v}</div><div className="text-sm text-slate-400">{l}</div></div>
          ))}
        </div>
      </section>
      <section id="features" className="max-w-5xl mx-auto px-8 py-24">
        <h2 className="text-4xl text-center mb-4" style={{fontFamily:'var(--font-serif)'}}>Everything to run a tight operation</h2>
        <p className="text-slate-400 text-center mb-16 text-lg">Built by someone who spent 8 years in telecoms construction.</p>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            ['📋','Smart Quoting','AI-powered line items. One-click variation orders. Email with your branding.'],
            ['🧾','Invoicing','Tax invoices with GST. Email delivery. Track paid, overdue, disputed.'],
            ['👥','CRM','Clients, subcontractors, suppliers. Follow-ups. Contact history.'],
            ['📈','P&L Report','Real-time profit and loss by month or FY. Revenue vs cost breakdown.'],
            ['🏦','BAS Ready','Auto-calculates G1–G11 for your quarterly BAS lodgement.'],
            ['🔬','Job Costing','Actual margin per project. Revenue vs costs vs labour.'],
            ['⏱️','Timesheets','Crew hours with overtime. Billable vs non-billable. Labour cost per project.'],
            ['📦','Purchase Orders','Track every supplier order. Delivery status. Committed spend.'],
            ['🤖','AI Quote Generator','Describe the job → Claude generates professional line items with AU rates.'],
          ].map(([icon,title,desc]) => (
            <div key={title} className="bg-white/5 rounded-xl p-6 border border-white/10 hover:border-[#e07b2e]/40">
              <div className="text-3xl mb-3">{icon}</div>
              <h3 className="font-bold text-lg mb-2">{title}</h3>
              <p className="text-slate-400 text-sm leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="max-w-4xl mx-auto px-8 pb-24">
        <h2 className="text-4xl text-center mb-12" style={{fontFamily:'var(--font-serif)'}}>Simple, honest pricing</h2>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            {name:'Starter',price:'$49',desc:'1 user · 50 clients',features:['All core modules','Quotes + Invoices','P&L + BAS','Email support'],accent:false},
            {name:'Pro',price:'$99',desc:'5 users · Unlimited',features:['Everything in Starter','🤖 AI Quote Generator','Job Costing','Priority support'],accent:true},
            {name:'Agency',price:'$199',desc:'20 users · White label',features:['Everything in Pro','White label branding','Custom domain','Dedicated onboarding'],accent:false},
          ].map(p => (
            <div key={p.name} className={`rounded-xl p-6 border ${p.accent ? 'bg-[#e07b2e]/10 border-[#e07b2e]' : 'bg-white/5 border-white/10'}`}>
              {p.accent && <div className="text-[#e07b2e] text-xs font-mono font-bold tracking-widest mb-3">MOST POPULAR</div>}
              <div className="font-bold text-xl mb-1">{p.name}</div>
              <div className="mb-2"><span className="text-4xl" style={{fontFamily:'var(--font-serif)'}}>{p.price}</span><span className="text-slate-400 text-sm">/month</span></div>
              <p className="text-slate-400 text-xs font-mono mb-5">{p.desc}</p>
              <ul className="space-y-2 mb-6">{p.features.map(f => <li key={f} className="text-sm flex items-start gap-2"><span className="text-green-400">✓</span>{f}</li>)}</ul>
              <Link href="/auth/signup" className={`block text-center py-2.5 rounded-lg text-sm font-bold ${p.accent ? 'bg-[#e07b2e] text-white' : 'bg-white/10 text-white'}`}>Start free trial</Link>
            </div>
          ))}
        </div>
      </section>
      <footer className="border-t border-white/10 py-8 px-8 text-center text-slate-500 text-sm font-mono">
        SiteOps © {new Date().getFullYear()} · Built for Australian trade contractors
      </footer>
    </main>
  )
}
