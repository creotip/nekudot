import { useCallback, useEffect, useState } from 'react'

export type ThemeMode = 'auto' | 'light' | 'dark'
const KEY = 'nekudot:theme'
const mq = () => window.matchMedia('(prefers-color-scheme: dark)')

export const getMode = (): ThemeMode => {
  try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'auto' } catch { return 'auto' }
}
export const resolve = (m: ThemeMode): 'light' | 'dark' => (m === 'auto' ? (mq().matches ? 'dark' : 'light') : m)

export function applyTheme(m = getMode()) {
  const r = resolve(m)
  document.documentElement.dataset.theme = r
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', r === 'dark' ? '#0e1630' : '#ffc42e')
}

export function useTheme() {
  const [mode, setModeState] = useState<ThemeMode>(getMode)
  const [resolved, setResolved] = useState(() => resolve(getMode()))
  useEffect(() => {
    const sync = () => { applyTheme(mode); setResolved(resolve(mode)) }
    sync()
    const m = mq()
    m.addEventListener('change', sync)
    return () => m.removeEventListener('change', sync)
  }, [mode])
  const setMode = useCallback((m: ThemeMode) => {
    try { localStorage.setItem(KEY, m) } catch { /* private mode */ }
    setModeState(m)
  }, [])
  /** tap cycles auto -> light -> dark */
  const cycle = useCallback(() => setMode(mode === 'auto' ? 'light' : mode === 'light' ? 'dark' : 'auto'), [mode, setMode])
  return { mode, resolved, setMode, cycle }
}
