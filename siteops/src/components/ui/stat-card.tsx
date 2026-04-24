import { cn } from '@/lib/utils'

interface StatCardProps {
  label: string
  value: string | number
  sub?: string
  accent?: 'blue' | 'green' | 'red' | 'orange' | 'yellow' | 'navy'
  valueColor?: 'green' | 'red' | 'default'
  className?: string
}

const ACCENT_BORDER: Record<string, string> = {
  blue:   'border-t-brand',
  green:  'border-t-emerald-500',
  red:    'border-t-red-500',
  orange: 'border-t-accent',
  yellow: 'border-t-yellow-400',
  navy:   'border-t-navy',
}

const VALUE_COLOR: Record<string, string> = {
  green:   'text-emerald-600',
  red:     'text-red-600',
  default: 'text-navy',
}

export function StatCard({ label, value, sub, accent = 'blue', valueColor = 'default', className }: StatCardProps) {
  return (
    <div className={cn(
      'bg-white rounded-xl shadow-sm border-t-4 p-5 relative overflow-hidden',
      ACCENT_BORDER[accent],
      className
    )}>
      <div className="absolute right-0 bottom-0 w-20 h-20 rounded-full bg-slate-50 -mr-4 -mb-4" />
      <p className="text-[10px] font-mono font-medium text-slate-400 uppercase tracking-widest mb-1.5">{label}</p>
      <p className={cn('font-serif text-3xl leading-none', VALUE_COLOR[valueColor])}>{value}</p>
      {sub && <p className="text-[11px] text-slate-400 mt-1.5 font-mono">{sub}</p>}
    </div>
  )
}
