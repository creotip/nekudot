import { useEffect, useState, type ReactNode } from 'react'
import { ChevronLeft, Download, KeyRound, LogOut, Minus, Plus, Moon, SunMedium, SunMoon, Type, Volume2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ToyButton } from './Toy'
import { useSound } from '@/lib/sound'
import { useTheme } from '@/lib/theme'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { api } from '@/lib/api'
import { useApp } from '@/lib/store'
import { BEHAVIOR_EMOJIS, inkOn, KID_COLORS, KID_EMOJIS } from '@/lib/ui-utils'
import type { Behavior, Kid } from '@/lib/types'

/* ---------- shared ---------- */
function FormSheet({ open, onClose, title, onSubmit, submitLabel = 'שמירה', onDelete, children }: {
  open: boolean; onClose: () => void; title: string; onSubmit: () => Promise<void> | void
  submitLabel?: string; onDelete?: () => void; children: ReactNode
}) {
  const [busy, setBusy] = useState(false)
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-h-[85dvh] max-w-lg overflow-y-auto rounded-t-[2rem] border-t-[3px]! border-line! px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6">
        <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); try { await onSubmit() } finally { setBusy(false) } }}>
          <SheetHeader className="p-0 text-start"><SheetTitle className="font-display text-5xl font-normal">{title}</SheetTitle></SheetHeader>
          {children}
          <div className="sticky -bottom-1 flex gap-2 bg-popover pb-1 pt-3">
            <ToyButton type="submit" size="lg" disabled={busy} className="flex-1">{submitLabel}</ToyButton>
            {onDelete && <ToyButton tone="white" size="lg" onClick={onDelete} className="text-cherry">מחיקה</ToyButton>}
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}

const Field = ({ label, id, children }: { label: string; id?: string; children: ReactNode }) => (
  <div className="space-y-1.5"><Label htmlFor={id}>{label}</Label>{children}</div>
)
const textInput = 'h-12 rounded-xl border-2 border-line bg-card text-base'

function EmojiPicker({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((e) => (
        <button key={e} type="button" onClick={() => onChange(e)} aria-pressed={value === e}
          className={cn('grid size-11 place-items-center rounded-xl border-2 text-2xl transition-transform active:scale-90', value === e ? 'border-line bg-sun shadow-[0_3px_0_var(--line)]' : 'border-transparent bg-secondary')}>
          {e}
        </button>
      ))}
    </div>
  )
}

function Stepper({ value, onChange, step = 1, min = -1000, max = 100000, big }: { value: number; onChange: (n: number) => void; step?: number; min?: number; max?: number; big?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <ToyButton tone="white" aria-label="פחות" className="size-12 rounded-full p-0" onClick={() => onChange(Math.max(min, value - step))}><Minus /></ToyButton>
      <span className={cn('num min-w-16 text-center font-display', big ? 'text-4xl' : 'text-3xl', value < 0 && 'text-cherry')}>{value > 0 && min < 0 ? `+${value}` : value}</span>
      <ToyButton tone="white" aria-label="יותר" className="size-12 rounded-full p-0" onClick={() => onChange(Math.min(max, value + step))}><Plus /></ToyButton>
    </div>
  )
}

/* ---------- kid form ---------- */
function KidForm({ kid, open, onClose }: { kid: Kid | null; open: boolean; onClose: () => void }) {
  const { state, refresh, mutate, confirm } = useApp()
  const [f, setF] = useState({ name: '', emoji: '👧', color: KID_COLORS[0], goal: 100, reward: '' })
  useEffect(() => {
    if (open) setF(kid ? { name: kid.name, emoji: kid.emoji, color: kid.color, goal: kid.goal, reward: kid.reward }
      : { name: '', emoji: KID_EMOJIS[state!.kids.length % KID_EMOJIS.length], color: KID_COLORS[state!.kids.length % KID_COLORS.length], goal: 100, reward: '' })
  }, [open, kid, state])

  const save = async () => {
    await mutate(async () => {
      if (kid) await api('PUT', `/api/kids/${kid.id}`, f); else await api('POST', '/api/kids', f)
      await refresh(); onClose(); toast.success(kid ? 'נשמר' : `${f.name} נוסף/ה`)
    })
  }
  const del = async () => {
    if (!kid || !(await confirm({ title: `למחוק את ${kid.name}?`, body: 'גם כל ההיסטוריה של הילד/ה תימחק. אי אפשר לשחזר.', action: 'מחיקה', danger: true }))) return
    await mutate(async () => { await api('DELETE', `/api/kids/${kid.id}`); await refresh(); onClose() })
  }

  return (
    <FormSheet open={open} onClose={onClose} title={kid ? 'עריכת ילד/ה' : 'ילד/ה חדש/ה'} onSubmit={save} onDelete={kid ? del : undefined}>
      <div className="toy-sm flex items-center gap-3 rounded-2xl p-3" style={{ backgroundColor: f.color, color: inkOn(f.color) }}>
        <span className="grid size-12 place-items-center rounded-full bg-white/90 text-3xl">{f.emoji}</span>
        <span className="font-display text-4xl">{f.name || 'שם'}</span>
      </div>
      <Field label="שם" id="kname"><Input id="kname" required maxLength={30} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={textInput} /></Field>
      <Field label="אימוג׳י"><EmojiPicker value={f.emoji} onChange={(emoji) => setF({ ...f, emoji })} options={KID_EMOJIS} /></Field>
      <Field label="צבע">
        <div className="flex flex-wrap gap-2">
          {KID_COLORS.map((c) => (
            <button key={c} type="button" aria-label={c} aria-pressed={f.color === c} onClick={() => setF({ ...f, color: c })}
              className={cn('size-10 rounded-full border-4 transition-transform active:scale-90', f.color === c ? 'border-line shadow-[0_3px_0_var(--line)]' : 'border-transparent')} style={{ backgroundColor: c }} />
          ))}
        </div>
      </Field>
      <Field label="כמה נקודות עד הפרס?"><Stepper value={f.goal} onChange={(goal) => setF({ ...f, goal })} step={10} min={10} big /></Field>
      <Field label="הפרס" id="kreward"><Input id="kreward" maxLength={80} value={f.reward} onChange={(e) => setF({ ...f, reward: e.target.value })} placeholder="למשל: יום כיף בפארק" className={textInput} /></Field>
    </FormSheet>
  )
}

/* ---------- behavior form ---------- */
function BehaviorForm({ b, open, onClose }: { b: Behavior | null; open: boolean; onClose: () => void }) {
  const { refresh, mutate, confirm } = useApp()
  const [f, setF] = useState({ title: '', emoji: '⭐', points: 2 })
  useEffect(() => { if (open) setF(b ? { title: b.title, emoji: b.emoji, points: b.points } : { title: '', emoji: '⭐', points: 2 }) }, [open, b])
  const save = async () => {
    await mutate(async () => {
      if (b) await api('PUT', `/api/behaviors/${b.id}`, f); else await api('POST', '/api/behaviors', f)
      await refresh(); onClose(); toast.success('נשמר')
    })
  }
  const del = async () => {
    if (!b || !(await confirm({ title: `למחוק את "${b.title}"?`, body: 'נקודות שכבר חולקו לא ישתנו.', action: 'מחיקה', danger: true }))) return
    await mutate(async () => { await api('DELETE', `/api/behaviors/${b.id}`); await refresh(); onClose() })
  }
  return (
    <FormSheet open={open} onClose={onClose} title={b ? 'עריכת התנהגות' : 'התנהגות חדשה'} onSubmit={save} onDelete={b ? del : undefined}>
      <Field label="מה עושים?" id="btitle"><Input id="btitle" required maxLength={60} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="למשל: מתלבשת לבד" className={textInput} /></Field>
      <Field label="אימוג׳י"><EmojiPicker value={f.emoji} onChange={(emoji) => setF({ ...f, emoji })} options={BEHAVIOR_EMOJIS} /></Field>
      <Field label="כמה נקודות? (מינוס מפחית)"><Stepper value={f.points} onChange={(points) => setF({ ...f, points })} big /></Field>
    </FormSheet>
  )
}

/* ---------- small forms ---------- */
function TitleForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, refresh, mutate } = useApp()
  const [title, setTitle] = useState('')
  useEffect(() => { if (open) setTitle(state!.title) }, [open, state])
  return (
    <FormSheet open={open} onClose={onClose} title="שם האפליקציה" onSubmit={() => mutate(async () => { await api('PUT', '/api/settings', { title }); await refresh(); onClose() }).then(() => undefined)}>
      <Field label="שם" id="ttl"><Input id="ttl" required maxLength={40} value={title} onChange={(e) => setTitle(e.target.value)} className={textInput} /></Field>
    </FormSheet>
  )
}
function PassForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { mutate } = useApp()
  const [oldP, setOld] = useState(''); const [newP, setNew] = useState('')
  useEffect(() => { if (open) { setOld(''); setNew('') } }, [open])
  return (
    <FormSheet open={open} onClose={onClose} title="החלפת קוד כניסה"
      onSubmit={() => mutate(async () => { await api('PUT', '/api/settings', { oldPasscode: oldP, newPasscode: newP }); onClose(); toast.success('הקוד הוחלף', { description: 'שאר המכשירים התנתקו' }) }).then(() => undefined)}>
      <Field label="הקוד הנוכחי" id="op"><Input id="op" type="password" required value={oldP} onChange={(e) => setOld(e.target.value)} className={textInput} /></Field>
      <Field label="קוד חדש (6 תווים לפחות)" id="np"><Input id="np" type="password" required minLength={6} value={newP} onChange={(e) => setNew(e.target.value)} className={textInput} /></Field>
    </FormSheet>
  )
}

/* ---------- screen ---------- */
const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mb-7"><h2 className="mb-3 text-4xl">{title}</h2>{children}</section>
)
const Row = ({ onClick, lead, title, sub, trail }: { onClick: () => void; lead: ReactNode; title: string; sub?: string; trail?: ReactNode }) => (
  <button onClick={onClick} className="flex w-full items-center gap-3 p-3 text-start transition-colors active:bg-secondary">
    {lead}
    <span className="min-w-0 flex-1"><span className="block truncate font-bold">{title}</span>{sub && <span className="block truncate text-sm text-muted-foreground">{sub}</span>}</span>
    {trail}<ChevronLeft className="size-5 shrink-0 text-muted-foreground" />
  </button>
)
const list = 'toy-sm divide-y-2 divide-line/10 overflow-hidden rounded-3xl bg-card'
const addBtn = 'mt-3 h-12 w-full gap-2 rounded-2xl border-2 border-dashed border-line/50 bg-transparent text-base font-bold text-foreground hover:bg-card'

export function Settings() {
  const { state, logout } = useApp()
  const { on: soundOn, toggle: toggleSound } = useSound()
  const { mode, cycle: cycleTheme } = useTheme()
  const [kidSheet, setKidSheet] = useState<{ kid: Kid | null } | null>(null)
  const [behSheet, setBehSheet] = useState<{ b: Behavior | null } | null>(null)
  const [titleOpen, setTitleOpen] = useState(false)
  const [passOpen, setPassOpen] = useState(false)

  return (
    <div>
      <h1 className="mb-5 mt-3 text-5xl">הגדרות</h1>

      <Section title="ילדים">
        {state!.kids.length > 0 && (
          <div className={list}>
            {state!.kids.map((k) => (
              <Row key={k.id} onClick={() => setKidSheet({ kid: k })} title={k.name} sub={`יעד ${k.goal}${k.reward ? ` · ${k.reward}` : ''}`}
                lead={<span className="toy-sm grid size-11 place-items-center rounded-full text-2xl" style={{ backgroundColor: k.color }}>{k.emoji}</span>} />
            ))}
          </div>
        )}
        <Button variant="outline" onClick={() => setKidSheet({ kid: null })} className={addBtn}><Plus className="size-4" /> הוספת ילד/ה</Button>
      </Section>

      <Section title="התנהגויות ונקודות">
        {state!.behaviors.length > 0 && (
          <div className={list}>
            {state!.behaviors.map((b) => (
              <Row key={b.id} onClick={() => setBehSheet({ b })} title={b.title} lead={<span className="grid size-11 place-items-center rounded-full bg-secondary text-2xl">{b.emoji}</span>}
                trail={<span className={cn('num rounded-lg border-2 border-line px-2 py-0.5 font-display text-2xl', b.points >= 0 ? 'bg-sun text-[#14213d]' : 'bg-cherry text-white')}>{b.points > 0 ? `+${b.points}` : b.points}</span>} />
            ))}
          </div>
        )}
        <Button variant="outline" onClick={() => setBehSheet({ b: null })} className={addBtn}><Plus className="size-4" /> הוספת התנהגות</Button>
      </Section>

      <Section title="כללי">
        <div className={list}>
          <Row onClick={cycleTheme} title="מראה" sub={mode === 'auto' ? 'אוטומטי (לפי הטלפון)' : mode === 'light' ? 'בהיר' : 'כהה'} lead={<span className="grid size-11 place-items-center rounded-full bg-secondary">{mode === 'auto' ? <SunMoon className="size-5" /> : mode === 'light' ? <SunMedium className="size-5" /> : <Moon className="size-5" />}</span>} />
          <Row onClick={toggleSound} title="צלילים" sub={soundOn ? 'פועלים' : 'מושתקים'} lead={<span className="grid size-11 place-items-center rounded-full bg-secondary"><Volume2 className="size-5" /></span>}
            trail={<span aria-hidden className={cn('toy-sm relative h-7 w-12 rounded-full transition-colors', soundOn ? 'bg-sun' : 'bg-secondary')}><span className={cn('absolute top-0.5 size-5 rounded-full border-2 border-line bg-white transition-all', soundOn ? 'start-[1.35rem]' : 'start-0.5')} /></span>} />
          <Row onClick={() => setTitleOpen(true)} title="שם האפליקציה" sub={state!.title} lead={<span className="grid size-11 place-items-center rounded-full bg-secondary"><Type className="size-5" /></span>} />
          <Row onClick={() => setPassOpen(true)} title="החלפת קוד כניסה" lead={<span className="grid size-11 place-items-center rounded-full bg-secondary"><KeyRound className="size-5" /></span>} />
          <Row onClick={() => { window.location.href = '/api/export' }} title="הורדת גיבוי" sub="קובץ JSON עם כל הנתונים" lead={<span className="grid size-11 place-items-center rounded-full bg-secondary"><Download className="size-5" /></span>} />
          <Row onClick={logout} title="התנתקות" lead={<span className="grid size-11 place-items-center rounded-full bg-secondary"><LogOut className="size-5" /></span>} />
        </div>
      </Section>

      <KidForm kid={kidSheet?.kid ?? null} open={!!kidSheet} onClose={() => setKidSheet(null)} />
      <BehaviorForm b={behSheet?.b ?? null} open={!!behSheet} onClose={() => setBehSheet(null)} />
      <TitleForm open={titleOpen} onClose={() => setTitleOpen(false)} />
      <PassForm open={passOpen} onClose={() => setPassOpen(false)} />
    </div>
  )
}
