import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Minus, Moon, Pencil, Plus, SunMedium, SunMoon, Volume2, VolumeX } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useApp } from '@/lib/store'
import { useSound } from '@/lib/sound'
import { useTheme } from '@/lib/theme'
import { inkOn } from '@/lib/ui-utils'
import type { Behavior, Kid } from '@/lib/types'
import { RollingNumber } from './RollingNumber'
import { ToyButton } from './Toy'
import { Trail } from './Trail'

const sign = (n: number) => (n > 0 ? `+${n}` : String(n))
const PASTELS = ['#bfe3ff', '#ffd1e3', '#ffe9a6', '#c4f0d8']
const SEL_KEY = 'nekudot:sel'

/* ---------- player switcher ---------- */
function Chip({ active, onClick, color, emoji, label, sub }: { active: boolean; onClick: () => void; color: string; emoji: string; label: string; sub?: number }) {
  return (
    <button role="tab" aria-selected={active} onClick={onClick} className="relative flex w-[78px] shrink-0 snap-start flex-col items-center gap-1 pb-2 outline-none focus-visible:[&>span:first-child]:ring-4 focus-visible:[&>span:first-child]:ring-ring/60">
      <motion.span
        animate={{ y: active ? -5 : 0, scale: active ? 1.08 : 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 22 }}
        className="toy grid size-16 place-items-center rounded-full text-[2rem]"
        style={{ background: color, boxShadow: active ? '0 8px 0 var(--line)' : '0 3px 0 var(--line)' }}
      >
        {emoji}
      </motion.span>
      <span className={cn('max-w-full truncate text-sm font-bold transition-opacity', !active && 'opacity-60')}>{label}</span>
      {sub !== undefined && <span className="num -mt-1 font-display text-xs opacity-60">{sub}</span>}
      {active && <motion.span layoutId="chip-mark" className="absolute -bottom-0.5 h-1.5 w-7 rounded-full bg-foreground" />}
    </button>
  )
}

/* ---------- hero for one kid ---------- */
function Hero({ kid, onRedeem }: { kid: Kid; onRedeem: (e: React.MouseEvent) => void }) {
  const ink = inkOn(kid.color)
  const hit = kid.points >= kid.goal
  return (
    <motion.section
      key={kid.id}
      initial={{ opacity: 0, y: 14, rotate: -1.2 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      className="toy rounded-[1.9rem] p-4 pb-4"
      style={{ background: kid.color, color: ink }}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-6xl leading-[1.05]">{kid.name}</h2>
          <span className="toy-sm mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-bold text-[#14213d]">
            <span aria-hidden>🎁</span><span className="truncate">{kid.reward || `${kid.goal} נקודות`}</span>
          </span>
        </div>
        <div className="shrink-0 text-end leading-none">
          <RollingNumber value={kid.points} className="font-display text-[6.5rem]" />
          <div className="num mt-1 text-sm font-bold opacity-80">מתוך {kid.goal}</div>
        </div>
      </div>
      <Trail points={kid.points} goal={kid.goal} emoji={kid.emoji} />
      <div className="mt-3">
        {hit ? (
          <ToyButton tone="sun" size="lg" onClick={onRedeem} className="w-full animate-pulse">🎁 מימוש הפרס</ToyButton>
        ) : (
          <p className="text-center text-sm font-bold">עוד <span className="num">{kid.goal - kid.points}</span> נקודות עד הפרס</p>
        )}
      </div>
    </motion.section>
  )
}

function AllHero({ kids }: { kids: Kid[] }) {
  return (
    <motion.section initial={{ opacity: 0, y: 14, rotate: 1.2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      className="toy rounded-[1.9rem] bg-card p-4">
      <h2 className="text-5xl">כולם יחד</h2>
      <p className="mb-3 text-sm text-muted-foreground">כל נקודה שתלחצו תתווסף לכל הילדים</p>
      <ul className="space-y-3">
        {kids.map((k) => (
          <li key={k.id} className="flex items-center gap-3">
            <span className="toy-sm grid size-11 shrink-0 place-items-center rounded-full text-2xl" style={{ background: k.color }}>{k.emoji}</span>
            <div className="min-w-0 flex-1">
              <div className="flex justify-between text-sm font-bold"><span className="truncate">{k.name}</span><span className="num">{k.points}/{k.goal}</span></div>
              <div className="toy-sm mt-1 h-3.5 overflow-hidden rounded-full bg-secondary">
                <motion.div className="h-full rounded-full" style={{ background: k.color }} initial={{ width: 0 }} animate={{ width: `${Math.min(100, (k.points / k.goal) * 100)}%` }} transition={{ type: 'spring', stiffness: 80, damping: 16 }} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </motion.section>
  )
}

/* ---------- manual points ---------- */
function ManualSheet({ kids, open, onClose }: { kids: Kid[]; open: boolean; onClose: () => void }) {
  const { manual } = useApp()
  const [delta, setDelta] = useState(5)
  const [reason, setReason] = useState('')
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!delta) return
    for (const k of kids) await manual(k, delta, reason.trim())
    setReason(''); onClose()
  }
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-[2rem] border-t-[3px]! border-line! px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6">
        <form onSubmit={submit} className="space-y-4">
          <SheetHeader className="p-0 text-start"><SheetTitle className="font-display text-5xl font-normal">נקודות מיוחדות{kids.length === 1 ? ` ל${kids[0].name}` : ' לכולם'}</SheetTitle></SheetHeader>
          <div className="flex items-center justify-center gap-5">
            <ToyButton tone="white" aria-label="הפחתה" className="size-14 rounded-full p-0" onClick={() => setDelta((d) => d - 1)}><Minus /></ToyButton>
            <span className={cn('num min-w-24 text-center font-display text-8xl', delta < 0 ? 'text-cherry' : 'text-mint')}>{sign(delta)}</span>
            <ToyButton tone="white" aria-label="הוספה" className="size-14 rounded-full p-0" onClick={() => setDelta((d) => d + 1)}><Plus /></ToyButton>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reason">על מה? (לא חובה)</Label>
            <Input id="reason" value={reason} maxLength={60} onChange={(e) => setReason(e.target.value)} placeholder="למשל: עזר לאחותו בלי שביקשו" className="h-12 rounded-xl border-2 border-line bg-card text-base" />
          </div>
          <ToyButton type="submit" size="lg" disabled={!delta} className="w-full">שמירה</ToyButton>
        </form>
      </SheetContent>
    </Sheet>
  )
}

type Floater = { id: number; x: number; y: number; text: string; positive: boolean }
let floaterId = 0

export function Home({ goSettings }: { goSettings: () => void }) {
  const { state, award, awardAll, redeem } = useApp()
  const { on, toggle } = useSound()
  const { mode, cycle } = useTheme()
  const kids = state!.kids
  const [sel, setSel] = useState<number | 'all'>(() => {
    try { const v = localStorage.getItem(SEL_KEY); return v === 'all' ? 'all' : v ? Number(v) : 0 } catch { return 0 }
  })
  const [floaters, setFloaters] = useState<Floater[]>([])
  const [manualOpen, setManualOpen] = useState(false)

  const current: Kid | 'all' | undefined = sel === 'all' && kids.length > 1 ? 'all' : kids.find((k) => k.id === sel) ?? kids[0]
  useEffect(() => { try { localStorage.setItem(SEL_KEY, current === 'all' ? 'all' : String(current?.id ?? 0)) } catch { /* ignore */ } }, [current])

  const today = new Date().toDateString()
  const todayPts = state!.log.filter((l) => !l.undone && l.delta > 0 && l.kind !== 'redeem' && new Date(l.ts).toDateString() === today).reduce((a, l) => a + l.delta, 0)
  const originOf = (e: { clientX: number; clientY: number }) => ({ x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight })

  const tap = (b: Behavior, e: React.MouseEvent) => {
    if (!current) return
    setFloaters((f) => [...f, { id: ++floaterId, x: e.clientX, y: e.clientY, text: sign(b.points), positive: b.points >= 0 }])
    if (current === 'all') awardAll(kids, b, originOf(e)); else award(current, b, originOf(e))
  }

  return (
    <div>
      <header className="mb-1 mt-3 flex items-center justify-between gap-3">
        <h1 className="truncate text-5xl">{state!.title}</h1>
        <div className="flex items-center gap-2">
          <button onClick={cycle} aria-label={`מראה: ${mode === 'auto' ? 'אוטומטי' : mode === 'light' ? 'בהיר' : 'כהה'}`} className="toy-sm press grid size-10 place-items-center rounded-full bg-card outline-none focus-visible:ring-4 focus-visible:ring-ring/60">
            {mode === 'auto' ? <SunMoon className="size-5" /> : mode === 'light' ? <SunMedium className="size-5" /> : <Moon className="size-5" />}
          </button>
          <button onClick={toggle} aria-label={on ? 'השתקת צלילים' : 'הפעלת צלילים'} aria-pressed={on} className="toy-sm press grid size-10 place-items-center rounded-full bg-card outline-none focus-visible:ring-4 focus-visible:ring-ring/60">
            {on ? <Volume2 className="size-5" /> : <VolumeX className="size-5 opacity-60" />}
          </button>
          <motion.span key={todayPts} initial={{ scale: 1.25, rotate: 4 }} animate={{ scale: 1, rotate: -3 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}
            className="toy-sm rounded-full bg-sun px-3 py-1 text-sm font-bold text-[#14213d]">
            היום <span className="num">+{todayPts}</span>
          </motion.span>
        </div>
      </header>

      {kids.length === 0 || !current ? (
        <div className="toy mt-5 rounded-[1.9rem] bg-card p-8 text-center">
          <p className="text-6xl">🎲</p>
          <h2 className="mt-3 text-5xl">מתחילים את המשחק</h2>
          <p className="mx-auto mt-1 max-w-64 text-muted-foreground">הוסיפו ילד/ה, בחרו יעד ופרס, ואז אפשר לחלק את הנקודות הראשונות.</p>
          <ToyButton onClick={goSettings} size="lg" className="mt-5">הוספת ילד/ה</ToyButton>
        </div>
      ) : (
        <>
          <div role="tablist" aria-label="בחירת ילד/ה" className="scrollbar-none -mx-4 mt-3 flex snap-x gap-2 overflow-x-auto px-4 pt-3">
            {kids.map((k) => <Chip key={k.id} active={current !== 'all' && current.id === k.id} onClick={() => setSel(k.id)} color={k.color} emoji={k.emoji} label={k.name} />)}
            {kids.length > 1 && <Chip active={current === 'all'} onClick={() => setSel('all')} color="#ffc42e" emoji="🌟" label="כולם" />}
          </div>

          <div className="mt-2">
            <AnimatePresence mode="wait" initial={false}>
              {current === 'all'
                ? <AllHero key="all" kids={kids} />
                : <Hero key={current.id} kid={current} onRedeem={(e) => redeem(current, originOf(e))} />}
            </AnimatePresence>
          </div>

          <h2 className="mb-4 mt-8 text-4xl">על מה מגיעות נקודות?</h2>
          {state!.behaviors.length === 0 ? (
            <p className="toy-sm rounded-3xl bg-card p-6 text-center text-muted-foreground">עוד אין התנהגויות. מוסיפים אותן בהגדרות.</p>
          ) : (
            <motion.div key={current === 'all' ? 'all' : current.id} className="grid grid-cols-2 gap-x-3 gap-y-5" initial="hide" animate="show" variants={{ show: { transition: { staggerChildren: 0.04, delayChildren: 0.1 } } }}>
              {state!.behaviors.map((b) => (
                <motion.button
                  key={b.id}
                  variants={{ hide: { opacity: 0, y: 14, scale: 0.94 }, show: { opacity: 1, y: 0, scale: 1 } }}
                  whileTap={{ y: 4, boxShadow: '0 1px 0 var(--line)' }}
                  onClick={(e) => tap(b, e)}
                  className="toy relative flex min-h-36 flex-col items-center justify-center gap-2 rounded-3xl bg-card px-3 pb-4 pt-6 outline-none focus-visible:ring-4 focus-visible:ring-ring/60"
                >
                  <span className="grid size-16 place-items-center rounded-full border-2 border-line text-4xl" style={{ background: PASTELS[b.id % PASTELS.length] }}>{b.emoji}</span>
                  <span className="text-center text-base font-bold leading-tight">{b.title}</span>
                  <span className={cn('num absolute -top-3 start-3 -rotate-6 rounded-lg border-2 border-line px-2 py-0.5 font-display text-3xl shadow-[0_2px_0_var(--line)]', b.points >= 0 ? 'bg-sun text-[#14213d]' : 'bg-cherry text-white')}>{sign(b.points)}</span>
                </motion.button>
              ))}
            </motion.div>
          )}

          <ToyButton tone="white" onClick={() => setManualOpen(true)} className="mt-6 w-full text-lg"><Pencil className="size-4" /> נקודות מיוחדות</ToyButton>
        </>
      )}

      {floaters.map((f) => (
        <motion.span
          key={f.id}
          initial={{ opacity: 1, y: -10, scale: 0.7 }}
          animate={{ opacity: 0, y: -120, scale: 1.45 }}
          transition={{ duration: 0.95, ease: 'easeOut' }}
          onAnimationComplete={() => setFloaters((fs) => fs.filter((x) => x.id !== f.id))}
          style={{ left: f.x, top: f.y, color: f.positive ? '#ffc42e' : '#ff5a3c', WebkitTextStroke: '2px #14213d', paintOrder: 'stroke fill' }}
          className="num pointer-events-none fixed z-[90] -translate-x-1/2 font-display text-6xl"
        >
          {f.text}
        </motion.span>
      ))}
      {current && <ManualSheet kids={current === 'all' ? kids : [current]} open={manualOpen} onClose={() => setManualOpen(false)} />}
    </div>
  )
}
