import { cn, getStatusColor } from '@/lib/utils'

interface BadgeProps {
  label: string
  className?: string
  variant?: 'status' | 'custom'
}

export function Badge({ label, className, variant = 'status' }: BadgeProps) {
  return (
    <span className={cn(
      'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold font-mono tracking-wide',
      variant === 'status' ? getStatusColor(label) : '',
      className
    )}>
      {label}
    </span>
  )
}
