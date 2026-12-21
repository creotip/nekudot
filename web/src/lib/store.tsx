import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { api } from './api'
import { sfx } from './sound'
import { celebrate } from './ui-utils'
import type { AppState, Behavior, Kid, Status } from './types'
import { ConfirmSheet, type ConfirmOpts } from '@/components/ConfirmSheet'

type Origin = { x: number; y: number }
type Ctx = {
  status: Status | null
  state: AppState | null
  refresh: () => Promise<void>
  mutate: <T>(fn: () => Promise<T>) => Promise<T | undefined>
  award: (kid: Kid, b: Behavior, origin?: Origin) => Promise<void>
  awardAll: (kids: Kid[], b: Behavior, origin?: Origin) => Promise<void>
  manual: (kid: Kid, delta: number, title: string) => Promise<void>
  undo: (logId: number | number[]) => Promise<void>
  redeem: (kid: Kid, origin?: Origin) => Promise<void>
  confirm: (o: ConfirmOpts) => Promise<boolean>
  logout: () => Promise<void>
}
const AppCtx = createContext<Ctx>(null as never)
export const useApp = () => useContext(AppCtx)

const sign = (n: number) => (n > 0 ? `+${n}` : String(n))

export function AppProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status | null>(null)
  const [state, setState] = useState<AppState | null>(null)
  const [pending, setPending] = useState<{ opts: ConfirmOpts; resolve: (v: boolean) => void } | null>(null)

  const refresh = useCallback(async () => {
    try {
      const st = await api<Status>('GET', '/api/status')
      setStatus(st)
      setState(st.authed ? await api<AppState>('GET', '/api/state') : null)
    } catch {
      toast.error('אין חיבור לשרת. בדקו שהאפליקציה רצה על המק')
    }
  }, [])

  useEffect(() => {
    refresh()
    const onUnauth = () => { setState(null); setStatus((s) => (s ? { ...s, authed: false } : s)) }
    window.addEventListener('nekudot:unauth', onUnauth)
    return () => window.removeEventListener('nekudot:unauth', onUnauth)
  }, [refresh])

  // keep both parents' phones in sync when the app comes back to the foreground
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && status?.authed && refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [status?.authed, refresh])

  const mutate = useCallback(async <T,>(fn: () => Promise<T>) => {
    try { return await fn() } catch (e: any) { toast.error(e.message); return undefined }
  }, [])

  const undo = useCallback(async (ids: number | number[]) => {
    await mutate(async () => {
      let next: AppState | null = null
      for (const id of [ids].flat()) next = await api<AppState>('POST', '/api/undo', { log_id: id })
      if (next) setState(next)
      sfx('undo')
      toast('בוטל')
    })
  }, [mutate])

  const award: Ctx['award'] = useCallback(async (kid, b, origin) => {
    await mutate(async () => {
      const before = kid.points
      const next = await api<AppState>('POST', '/api/award', { kid_id: kid.id, behavior_id: b.id })
      setState(next)
      const nk = next.kids.find((k) => k.id === kid.id)!
      const last = next.log[0]
      if (before < nk.goal && nk.points >= nk.goal) {
        sfx('win'); celebrate(nk.color, origin)
        toast.success(`${nk.name} הגיע/ה ליעד`, { description: nk.reward ? `הפרס: ${nk.reward}` : undefined })
      } else {
        sfx(b.points >= 0 ? 'pop' : 'minus')
        toast(`${sign(last.delta)} ל${nk.name}`, { description: b.title, action: { label: 'בטל', onClick: () => undo(last.id) } })
      }
      navigator.vibrate?.(25)
    })
  }, [mutate, undo])

  const awardAll: Ctx['awardAll'] = useCallback(async (kids, b, origin) => {
    await mutate(async () => {
      const ids: number[] = []
      let next: AppState | null = null
      let someoneWon = false
      for (const kid of kids) {
        next = await api<AppState>('POST', '/api/award', { kid_id: kid.id, behavior_id: b.id })
        ids.push(next.log[0].id)
        const nk = next.kids.find((k) => k.id === kid.id)!
        if (kid.points < nk.goal && nk.points >= nk.goal) someoneWon = true
      }
      if (!next) return
      setState(next)
      if (someoneWon) { sfx('win'); celebrate('#ffc42e', origin); toast.success('מישהו הגיע ליעד', { description: 'אפשר לממש את הפרס במסך הבית' }) }
      else {
        sfx(b.points >= 0 ? 'pop' : 'minus')
        toast(`${sign(b.points)} לכולם`, { description: b.title, action: { label: 'בטל', onClick: () => undo(ids) } })
      }
      navigator.vibrate?.(25)
    })
  }, [mutate, undo])

  const manual: Ctx['manual'] = useCallback(async (kid, delta, title) => {
    await mutate(async () => {
      setState(await api<AppState>('POST', '/api/award', { kid_id: kid.id, delta, title: title || 'ידני' }))
      sfx(delta >= 0 ? 'pop' : 'minus')
      toast(`${sign(delta)} ל${kid.name}`)
    })
  }, [mutate])

  const confirm = useCallback((opts: ConfirmOpts) => new Promise<boolean>((resolve) => setPending({ opts, resolve })), [])
  const settle = (v: boolean) => { pending?.resolve(v); setPending(null) }

  const redeem: Ctx['redeem'] = useCallback(async (kid, origin) => {
    const ok = await confirm({
      title: `למשש את הפרס של ${kid.name}?`,
      body: `${kid.reward || 'הפרס'} · הנקודות יתאפסו ל-0 וההיסטוריה תישמר.`,
      action: 'מימוש הפרס',
    })
    if (!ok) return
    await mutate(async () => {
      setState(await api<AppState>('POST', '/api/redeem', { kid_id: kid.id }))
      sfx('win'); celebrate(kid.color, origin)
      toast.success('הפרס מומש', { description: 'הנקודות אופסו, מתחילים סיבוב חדש' })
    })
  }, [confirm, mutate])

  const logout = useCallback(async () => {
    await api('POST', '/api/logout')
    setState(null)
    await refresh()
  }, [refresh])

  const value = useMemo(() => ({ status, state, refresh, mutate, award, awardAll, manual, undo, redeem, confirm, logout }),
    [status, state, refresh, mutate, award, awardAll, manual, undo, redeem, confirm, logout])

  return (
    <AppCtx.Provider value={value}>
      {children}
      <ConfirmSheet pending={pending?.opts ?? null} onResolve={settle} />
    </AppCtx.Provider>
  )
}
