import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const TONES = {
  sun: 'bg-sun text-[#14213d]',
  white: 'bg-card text-foreground',
  ink: 'bg-[#14213d] text-white',
  cherry: 'bg-cherry text-white',
  mint: 'bg-mint text-white',
} as const

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof TONES; size?: 'md' | 'lg' }

/** Chunky outlined button that sinks into its shadow when pressed. */
export function ToyButton({ tone = 'sun', size = 'md', className, type = 'button', ...props }: Props) {
  return (
    <button
      type={type}
      {...props}
      className={cn(
        'toy press inline-flex items-center justify-center gap-2 rounded-2xl font-display text-3xl outline-none focus-visible:ring-4 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-50',
        size === 'lg' ? 'h-14 px-6' : 'h-12 px-5',
        TONES[tone],
        className,
      )}
    />
  )
}
