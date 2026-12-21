import { motion } from 'motion/react'
import { Undo2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useApp } from '@/lib/store'
import { dayLabel, timeLabel } from '@/lib/ui-utils'
import type { AppState, LogEntry } from '@/lib/types'

const DAY_LETTERS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש']

/** Points earned per day for the last 7 days, one row per kid. Oldest day sits on the right (Hebrew reading order). */
function WeekCard({ state }: { state: AppState }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (6 - i)); return d
  })
  const rows = state.kids.map((k) => ({
    k,
    vals: days.map((d) => state.log
      .filter((l) => l.kid_id === k.id && !l.undone && l.kind !== 'redeem' && l.delta > 0 && new Date(l.ts).toDateString() === d.toDateString())
      .reduce((a, l) => a + l.delta, 0)),
  }))
  const max = Math.max(1, ...rows.flatMap((r) => r.vals))
  if (rows.length === 0) return null
  return (
    <section className="toy mb-7 rounded-[1.75rem] bg-card p-4">
      <h2 className="mb-3 text-4xl">השבוע</h2>
      <div className="space-y-4">
        {rows.map(({ k, vals }) => (
          <div key={k.id} className="flex items-end gap-3">
            <span className="toy-sm grid size-10 shrink-0 place-items-center rounded-full text-xl" style={{ background: k.color }}>{k.emoji}</span>
            <div className="flex h-16 flex-1 items-end gap-1.5">
              {vals.map((v, i) => (
                <div key={i} className="flex h-full flex-1 items-end">
                  {v > 0 ? (
                    <motion.div className="w-full rounded-md border-2 border-line" style={{ background: k.color }}
                      initial={{ height: 0 }} animate={{ height: `${Math.max(14, (v / max) * 100)}%` }}
                      transition={{ type: 'spring', stiffness: 160, damping: 16, delay: i * 0.04 }} />
                  ) : <div className="h-1.5 w-full rounded-full bg-line/15" />}
                </div>
              ))}
            </div>
            <span className="num w-10 shrink-0 text-end font-display text-4xl">{vals.reduce((a, b) => a + b, 0)}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-3">
        <span className="size-10 shrink-0" />
        <div className="flex flex-1 gap-1.5">
          {days.map((d, i) => (
            <span key={i} className={cn('flex-1 text-center text-xs', i === 6 ? 'font-bold text-foreground' : 'text-muted-foreground')}>{DAY_LETTERS[d.getDay()]}</span>
          ))}
        </div>
        <span className="w-10 shrink-0" />
      </div>
    </section>
  )
}

export function History() {
  const { state, undo } = useApp()
  const kids = new Map(state!.kids.map((k) => [k.id, k]))
  const groups: { label: string; items: LogEntry[] }[] = []
  for (const l of state!.log) {
    const label = dayLabel(l.ts)
    const g = groups[groups.length - 1]
    if (g?.label === label) g.items.push(l); else groups.push({ label, items: [l] })
  }

  return (
    <div>
      <h1 className="mb-4 mt-3 text-5xl">היסטוריה</h1>
      <WeekCard state={state!} />
      {groups.length === 0 ? (
        <div className="toy rounded-[1.75rem] bg-card p-8 text-center">
          <p className="text-5xl">📜</p>
          <p className="mt-3 text-2xl font-display">עוד אין פעילות</p>
          <p className="text-muted-foreground">כל נקודה שתחולק תופיע כאן, ואפשר לבטל בלחיצה.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.label}>
              <h2 className="mb-2 text-2xl text-muted-foreground">{g.label}</h2>
              <ul className="toy-sm divide-y-2 divide-line/10 overflow-hidden rounded-3xl bg-card">
                {g.items.map((l, i) => {
                  const kid = kids.get(l.kid_id)
                  return (
                    <motion.li key={l.id} layout initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 8) * 0.03 }}
                      className={cn('flex items-center gap-3 p-3', l.undone && 'opacity-45')}>
                      <span className="toy-sm grid size-11 shrink-0 place-items-center rounded-full text-xl" style={{ background: kid?.color ?? '#999' }}>{kid?.emoji ?? '🙂'}</span>
                      <div className="min-w-0 flex-1">
                        <p className={cn('truncate font-bold', l.undone && 'line-through')}>{l.title}</p>
                        <p className="text-sm text-muted-foreground">{l.kid_name} · <span className="num">{timeLabel(l.ts)}</span></p>
                      </div>
                      <span className={cn('num rounded-lg border-2 border-line px-2 py-0.5 font-display text-3xl', l.kind === 'redeem' ? 'bg-sky text-[#14213d]' : l.delta >= 0 ? 'bg-sun text-[#14213d]' : 'bg-cherry text-white')}>
                        {l.delta > 0 ? `+${l.delta}` : l.delta}
                      </span>
                      {!l.undone && l.kind !== 'redeem' && (
                        <button aria-label="ביטול" onClick={() => undo(l.id)} className="toy-sm press grid size-10 shrink-0 place-items-center rounded-full bg-card outline-none focus-visible:ring-4 focus-visible:ring-ring/60"><Undo2 className="size-4" /></button>
                      )}
                    </motion.li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
