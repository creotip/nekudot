import confetti from 'canvas-confetti'

/** Pick readable text colour (ink or white) for an arbitrary background hex. */
export function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return L > 0.42 ? '#241446' : '#ffffff'
}

export function celebrate(color = '#3aa0ff', origin = { x: 0.5, y: 0.5 }) {
  const colors = ['#ffc933', '#ffffff', color, '#12b886', '#f0457a']
  const fire = (ratio: number, opts: confetti.Options) =>
    confetti({ origin, colors, disableForReducedMotion: true, zIndex: 100, ticks: 220, ...opts, particleCount: Math.floor(160 * ratio) })
  fire(0.3, { spread: 30, startVelocity: 55 })
  fire(0.35, { spread: 80 })
  fire(0.25, { spread: 120, decay: 0.92, scalar: 0.9 })
  fire(0.1, { spread: 140, startVelocity: 25, scalar: 1.3 })
}

export const KID_COLORS = ['#3aa0ff', '#ff5a3c', '#22b573', '#ff8fb8', '#ffc42e', '#ff9a2e', '#2ec4c4', '#a78bfa']
export const KID_EMOJIS = ['👧', '👦', '👶', '🧒', '🦄', '🦁', '🐼', '🐯', '🐰', '🦊', '🐸', '🐙', '🚀', '⚽', '🎨', '🌈']
export const BEHAVIOR_EMOJIS = ['👕', '🪥', '🧸', '🤝', '🍽️', '📚', '🛏️', '🧼', '🥦', '😴', '🐕', '🗑️', '💬', '🎒', '🙏', '⭐']

export function dayLabel(ts: number) {
  const d = new Date(ts), t = new Date()
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((start(t) - start(d)) / 864e5)
  if (diff === 0) return 'היום'
  if (diff === 1) return 'אתמול'
  return d.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' })
}
export const timeLabel = (ts: number) => new Date(ts).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })
