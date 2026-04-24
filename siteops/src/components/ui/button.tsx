import { cn } from '@/lib/utils'
import { ButtonHTMLAttributes, forwardRef } from 'react'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'accent' | 'ghost' | 'danger' | 'nav'
  size?: 'sm' | 'md' | 'lg'
}

const VARIANTS: Record<string, string> = {
  primary: 'bg-brand text-white hover:bg-brand-light shadow-sm',
  accent:  'bg-accent text-white hover:bg-accent-light shadow-sm',
  ghost:   'bg-transparent text-slate-600 border border-slate-300 hover:border-brand hover:text-brand',
  danger:  'bg-red-600 text-white hover:bg-red-700',
  nav:     'bg-transparent text-slate-400 hover:text-white hover:bg-white/10',
}

const SIZES: Record<string, string> = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-6 py-3 text-base',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', className, children, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(
        'inline-flex items-center gap-2 rounded-lg font-bold font-sans transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
)
Button.displayName = 'Button'
