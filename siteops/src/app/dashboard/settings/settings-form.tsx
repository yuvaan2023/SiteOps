'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Organisation } from '@/types'

interface Props { org: Organisation | null }

export function SettingsForm({ org }: Props) {
  const supabase = createClient()
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)
    const form = new FormData(e.currentTarget)
    const updates = {
      name: form.get('name') as string,
      abn: form.get('abn') as string,
      acn: form.get('acn') as string,
      phone: form.get('phone') as string,
      email: form.get('email') as string,
      website: form.get('website') as string,
      address: form.get('address') as string,
      licence_number: form.get('licence_number') as string,
      bank_name: form.get('bank_name') as string,
      bank_bsb: form.get('bank_bsb') as string,
      bank_account: form.get('bank_account') as string,
      default_payment_terms: form.get('default_payment_terms') as string,
      default_gst_rate: parseFloat(form.get('default_gst_rate') as string) || 0.10,
      quote_validity_days: parseInt(form.get('quote_validity_days') as string) || 30,
      opening_balance: parseFloat(form.get('opening_balance') as string) || 0,
    }
    await supabase.from('organisations').update(updates).eq('id', org!.id)
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  const field = (label: string, name: string, opts?: { type?: string; placeholder?: string; defaultValue?: string | number; className?: string }) => (
    <div className={opts?.className}>
      <label className="block text-xs font-mono font-medium text-slate-500 uppercase tracking-widest mb-1.5">{label}</label>
      <input name={name} type={opts?.type || 'text'} placeholder={opts?.placeholder}
        defaultValue={opts?.defaultValue ?? (org as unknown as Record<string, string | number>)?.[name] ?? ''}
        className="w-full border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-[#1e5f99] focus:ring-2 focus:ring-[#1e5f99]/10" />
    </div>
  )

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Company details */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="font-bold text-slate-800 mb-5 flex items-center gap-2">🏢 Company Details</h2>
        <div className="grid grid-cols-2 gap-4">
          {field('Company / Trading Name *', 'name', { placeholder: 'Your company name', className: 'col-span-2' })}
          {field('ABN', 'abn', { placeholder: 'XX XXX XXX XXX' })}
          {field('ACN', 'acn', { placeholder: 'XXX XXX XXX' })}
          {field('Phone', 'phone', { placeholder: '04XX XXX XXX' })}
          {field('Email', 'email', { type: 'email', placeholder: 'admin@company.com.au' })}
          {field('Website', 'website', { placeholder: 'www.yourcompany.com.au' })}
          {field('Licence Number', 'licence_number', { placeholder: 'e.g. QBCC 123456' })}
          {field('Address', 'address', { placeholder: 'Street, Suburb, State, Postcode', className: 'col-span-2' })}
        </div>
      </div>

      {/* Banking */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="font-bold text-slate-800 mb-5">🏦 Banking & Payment</h2>
        <div className="grid grid-cols-2 gap-4">
          {field('Bank Account Name', 'bank_name', { placeholder: 'Account name' })}
          {field('BSB', 'bank_bsb', { placeholder: 'XXX-XXX' })}
          {field('Account Number', 'bank_account', { placeholder: 'XXXXXXXX' })}
          <div>
            <label className="block text-xs font-mono font-medium text-slate-500 uppercase tracking-widest mb-1.5">Default Payment Terms</label>
            <select name="default_payment_terms" defaultValue={org?.default_payment_terms || '30 days from invoice'}
              className="w-full border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-[#1e5f99]">
              <option>14 days from invoice</option>
              <option>30 days from invoice</option>
              <option>Progress claims</option>
              <option>COD</option>
            </select>
          </div>
        </div>
      </div>

      {/* Quote defaults */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="font-bold text-slate-800 mb-5">📋 Quote & Invoice Defaults</h2>
        <div className="grid grid-cols-3 gap-4">
          {field('Quote Validity (days)', 'quote_validity_days', { type: 'number', defaultValue: org?.quote_validity_days || 30 })}
          <div>
            <label className="block text-xs font-mono font-medium text-slate-500 uppercase tracking-widest mb-1.5">Default GST Rate</label>
            <select name="default_gst_rate" defaultValue={org?.default_gst_rate || 0.10}
              className="w-full border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-[#1e5f99]">
              <option value="0.10">10% GST</option>
              <option value="0">GST Free</option>
            </select>
          </div>
          {field('Opening Cash Balance ($)', 'opening_balance', { type: 'number', defaultValue: org?.opening_balance || 0 })}
        </div>
      </div>

      {/* Subscription */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="font-bold text-slate-800 mb-3">💳 Subscription</h2>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-bold capitalize">{org?.subscription_tier || 'Trial'} Plan</div>
            <div className="text-xs text-slate-500 font-mono mt-0.5">
              {org?.subscription_tier === 'trial'
                ? `Trial expires ${new Date(org?.trial_ends_at || '').toLocaleDateString('en-AU')}`
                : `Status: ${org?.subscription_status}`}
            </div>
          </div>
          <a href="https://siteops.lemonsqueezy.com/checkout" target="_blank" rel="noreferrer"
            className="bg-[#e07b2e] text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-[#f5a053] transition-colors">
            {org?.subscription_tier === 'trial' ? 'Upgrade Now →' : 'Manage Billing'}
          </a>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button type="submit" disabled={saving}
          className="bg-[#1e5f99] hover:bg-[#2878c4] text-white px-6 py-2.5 rounded-lg font-bold text-sm disabled:opacity-50 transition-colors">
          {saving ? 'Saving...' : '💾 Save Settings'}
        </button>
        {saved && <span className="text-green-600 text-sm font-mono font-bold">✅ Saved!</span>}
      </div>
    </form>
  )
}
