import type { Metadata, Viewport } from 'next'
import { Syne, DM_Mono, DM_Serif_Display } from 'next/font/google'
import './globals.css'

const syne = Syne({
  subsets: ['latin'],
  variable: '--font-syne',
  weight: ['400', '500', '600', '700', '800'],
})

const dmMono = DM_Mono({
  subsets: ['latin'],
  variable: '--font-dm-mono',
  weight: ['400', '500'],
})

const dmSerif = DM_Serif_Display({
  subsets: ['latin'],
  variable: '--font-dm-serif',
  weight: '400',
  style: ['normal', 'italic'],
})

export const metadata: Metadata = {
  title: { default: 'SiteOps', template: '%s | SiteOps' },
  description: 'Business operating system for Australian trade contractors.',
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${syne.variable} ${dmMono.variable} ${dmSerif.variable}`}>
      <body style={{ fontFamily: 'var(--font-syne), sans-serif' }} className="antialiased bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  )
}
