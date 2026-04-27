import { createServerSupabaseClient } from '@/lib/supabase/client'
import { formatDate } from '@/lib/utils'
import Link from 'next/link'

export default async function ContactsPage() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: member } = await supabase.from('org_members').select('org_id').eq('user_id', user!.id).single()
  const { data: contacts } = await supabase
    .from('contacts')
    .select('*, client:clients(company)')
    .eq('org_id', member?.org_id)
    .order('created_at', { ascending: false })

  const today = new Date().toISOString().split('T')[0]

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-serif)' }}>Contacts</h1>
          <p className="text-sm text-slate-500 font-mono mt-0.5">{contacts?.length || 0} contacts</p>
        </div>
        <Link href="/dashboard/contacts/new"
          className="bg-[#1e5f99] hover:bg-[#2878c4] text-white px-4 py-2 rounded-lg text-sm font-bold">
          + Add Contact
        </Link>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="w-full">
          <thead className="bg-[#0d1b2a] text-white">
            <tr>
              {['Name', 'Company', 'Role', 'Phone', 'Email', 'Last Contact', 'Follow-Up', 'Actions'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-widest font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!contacts?.length ? (
              <tr><td colSpan={8} className="px-4 py-16 text-center text-slate-400 font-mono text-sm">
                No contacts yet. <Link href="/dashboard/contacts/new" className="text-[#1e5f99] hover:underline">Add your first →</Link>
              </td></tr>
            ) : contacts.map((c: {
              id: string; first_name: string; last_name: string; role?: string
              phone?: string; email?: string; last_contact_date?: string
              follow_up_date?: string; client?: { company: string }
            }) => {
              const overdue = c.follow_up_date && c.follow_up_date < today
              return (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-bold text-sm">{c.first_name} {c.last_name}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">{c.client?.company || '—'}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{c.role || '—'}</td>
                  <td className="px-4 py-3 text-xs font-mono text-slate-600">{c.phone || '—'}</td>
                  <td className="px-4 py-3 text-xs font-mono text-slate-600">{c.email || '—'}</td>
                  <td className="px-4 py-3 text-xs font-mono text-slate-500">{formatDate(c.last_contact_date)}</td>
                  <td className="px-4 py-3">
                    {c.follow_up_date ? (
                      <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full ${overdue ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-700'}`}>
                        {formatDate(c.follow_up_date)}
                      </span>
                    ) : <span className="text-slate-400 text-xs">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/dashboard/contacts/${c.id}`}
                      className="text-xs bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg font-bold">Edit</Link>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
