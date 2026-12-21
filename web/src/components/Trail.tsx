import { useEffect } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'motion/react'

/* A two-row serpentine road, drawn right-to-left (Hebrew reading direction).
   Geometry is analytic so the token position needs no DOM measuring. */
const X0 = 332, XT = 64, XE = 296, R = 40, Y1 = 36, Y2 = 116
const L1 = X0 - XT, ARC = Math.PI * R, L2 = XE - XT, TOTAL = L1 + ARC + L2
const D = `M ${X0} ${Y1} H ${XT} A ${R} ${R} 0 0 0 ${XT} ${Y2} H ${XE}`
const STAR = 'M12 2.4l2.9 6.1 6.7.8-4.9 4.6 1.3 6.6L12 17.2 6 20.5l1.3-6.6L2.4 9.3l6.7-.8z'
const LINE = { stroke: 'var(--line)' } as const
const SPRING = { type: 'spring', stiffness: 70, damping: 13 } as const

export function at(p: number) {
  const s = Math.max(0, Math.min(1, p)) * TOTAL
  if (s <= L1) return { x: X0 - s, y: Y1 }
  if (s <= L1 + ARC) {
    const t = (s - L1) / R
    return { x: XT - R * Math.sin(t), y: Y1 + R - R * Math.cos(t) }
  }
  return { x: XT + (s - L1 - ARC), y: Y2 }
}

function Token({ p, emoji }: { p: number; emoji: string }) {
  const prog = useMotionValue(0)
  const x = useMotionValue(at(0).x)
  const y = useMotionValue(at(0).y)
  const hop = useMotionValue(0)
  const lift = useTransform([y, hop], ([a, b]: number[]) => a + b)
  const shadowY = useTransform(y, (v) => v + 19)

  useEffect(() => prog.on('change', (v) => { const c = at(v); x.set(c.x); y.set(c.y) }), [prog, x, y])
  useEffect(() => {
    const a = animate(prog, p, SPRING)
    const b = animate(hop, [0, -18, 0], { duration: 0.55, ease: 'easeOut' })
    return () => { a.stop(); b.stop() }
  }, [p, prog, hop])

  return (
    <>
      <motion.ellipse rx={13} ry={4} style={{ x, y: shadowY, fill: 'var(--line)', opacity: 0.28 }} />
      <motion.g style={{ x, y: lift }}>
        <circle r={19} fill="#fff" strokeWidth={3} style={LINE} />
        <text textAnchor="middle" dominantBaseline="central" fontSize={22} y={1}>{emoji}</text>
      </motion.g>
    </>
  )
}

export function Trail({ points, goal, emoji }: { points: number; goal: number; emoji: string }) {
  const p = Math.max(0, Math.min(1, points / goal))
  const hit = p >= 1
  const fin = at(1)
  return (
    <svg viewBox="0 0 360 158" className="mt-3 block w-full overflow-visible" role="img" aria-label={`${points} מתוך ${goal} נקודות`}>
      <path d={D} fill="none" strokeLinecap="round" strokeWidth={29} style={LINE} />
      <path d={D} fill="none" strokeLinecap="round" strokeWidth={22} stroke="#fff" />
      <path d={D} fill="none" strokeLinecap="round" strokeWidth={2} strokeDasharray="2 9" style={{ ...LINE, opacity: 0.22 }} />
      <motion.path
        d={D} fill="none" strokeLinecap="round" strokeWidth={15} stroke="#ffc42e"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: p, opacity: p > 0 ? 1 : 0 }}
        transition={SPRING}
      />

      <text x={X0 + 2} y={Y1 - 24} textAnchor="middle" fontSize={17}>🚩</text>

      {Array.from({ length: 9 }, (_, i) => {
        const q = (i + 1) / 10
        const c = at(q)
        const reached = p >= q - 1e-9
        return (
          <g key={i} transform={`translate(${c.x} ${c.y})`}>
            <motion.g initial={false} animate={{ scale: reached ? 1 : 0.8 }} transition={{ type: 'spring', stiffness: 400, damping: 12, delay: reached ? 0.35 + i * 0.05 : 0 }}>
              <circle r={9} strokeWidth={2.5} style={{ ...LINE, fill: reached ? '#ffc42e' : '#fff' }} />
              {reached && <path d={STAR} transform="translate(-5.5 -5.5) scale(.46)" style={{ fill: 'var(--line)' }} />}
            </motion.g>
          </g>
        )
      })}

      <g transform={`translate(${fin.x} ${fin.y})`}>
        {hit && (
          <motion.circle r={22} fill="none" strokeWidth={3} stroke="#ffc42e"
            animate={{ r: [22, 30], opacity: [0.9, 0] }} transition={{ repeat: Infinity, duration: 1.4, ease: 'easeOut' }} />
        )}
        <motion.g animate={hit ? { scale: [1, 1.14, 1] } : { scale: 1 }} transition={hit ? { repeat: Infinity, duration: 1.1 } : undefined}>
          <circle r={20} strokeWidth={3} style={{ ...LINE, fill: hit ? '#ffc42e' : '#fff' }} />
          <text textAnchor="middle" dominantBaseline="central" fontSize={21} y={1}>🎁</text>
        </motion.g>
      </g>

      <Token p={p} emoji={emoji} />
    </svg>
  )
}
