'use client'
import { cn } from '@/lib/utils'
import { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'

interface LabelProps { children: React.ReactNode; required?: boolean; className?: string }
export function Label({ children, required, className }: LabelProps) {
  return (
    <label className={cn('block text-[10px] font-mono font-medium text-slate-500 uppercase tracking-widest mb-1.5', className)}>
      {children}{required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
  )
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> { error?: string }
export function Input({ className, error, ...props }: InputProps) {
  return (
    <>
      <input className={cn(
        'w-full border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 transition-colors',
        error ? 'border-red-300 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#1e5f99] focus:ring-[#1e5f99]/10',
        className
      )} {...props} />
      {error && <p className="text-red-500 text-xs font-mono mt-1">{error}</p>}
    </>
  )
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> { error?: string }
export function Select({ className, error, children, ...props }: SelectProps) {
  return (
    <>
      <select className={cn(
        'w-full border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 transition-colors bg-white cursor-pointer',
        error ? 'border-red-300 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#1e5f99] focus:ring-[#1e5f99]/10',
        className
      )} {...props}>{children}</select>
      {error && <p className="text-red-500 text-xs font-mono mt-1">{error}</p>}
    </>
  )
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> { error?: string }
export function Textarea({ className, error, ...props }: TextareaProps) {
  return (
    <>
      <textarea className={cn(
        'w-full border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 transition-colors resize-y min-h-[80px]',
        error ? 'border-red-300 focus:border-red-500 focus:ring-red-500/10' : 'border-slate-200 focus:border-[#1e5f99] focus:ring-[#1e5f99]/10',
        className
      )} {...props} />
      {error && <p className="text-red-500 text-xs font-mono mt-1">{error}</p>}
    </>
  )
}

interface FormSectionProps { title: string; icon?: string; children: React.ReactNode }
export function FormSection({ title, icon, children }: FormSectionProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6">
      <h3 className="font-bold text-slate-800 mb-5">{icon && <span className="mr-2">{icon}</span>}{title}</h3>
      {children}
    </div>
  )
}

export function FormGrid({ cols = 2, children }: { cols?: 2 | 3 | 4; children: React.ReactNode }) {
  return (
    <div className={cn('grid gap-4', {
      'grid-cols-1 md:grid-cols-2': cols === 2,
      'grid-cols-1 md:grid-cols-3': cols === 3,
      'grid-cols-2 md:grid-cols-4': cols === 4,
    })}>
      {children}
    </div>
  )
}

export function FormField({ label, required, className, children }: {
  label: string; required?: boolean; className?: string; children: React.ReactNode
}) {
  return (
    <div className={className}>
      <Label required={required}>{label}</Label>
      {children}
    </div>
  )
}
