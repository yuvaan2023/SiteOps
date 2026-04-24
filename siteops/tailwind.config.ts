import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      fontFamily: {
        sans:  ['var(--font-syne)', 'sans-serif'],
        mono:  ['var(--font-mono)', 'monospace'],
        serif: ['var(--font-serif)', 'serif'],
      },
      colors: {
        navy: { DEFAULT: '#0d1b2a', 2: '#1a2e45' },
        brand: { DEFAULT: '#1e5f99', light: '#2878c4', faint: '#e8f0fb' },
        accent: { DEFAULT: '#e07b2e', light: '#f5a053', faint: '#fef3e8' },
      },
    },
  },
  plugins: [],
}
export default config
