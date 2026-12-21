import { useCallback, useState } from 'react'

const KEY = 'nekudot:sound'
let ctx: AudioContext | null = null

export const soundOn = () => {
  try { return localStorage.getItem(KEY) !== 'off' } catch { return true }
}
const store = (on: boolean) => {
  try { localStorage.setItem(KEY, on ? 'on' : 'off') } catch { /* private mode */ }
}

export function useSound() {
  const [on, setOn] = useState(soundOn)
  const toggle = useCallback(() => {
    setOn((v) => { store(!v); if (!v) sfx('pop'); return !v })
  }, [])
  return { on, toggle }
}

function blip(freq: number, at: number, dur: number, type: OscillatorType = 'sine', gain = 0.11, to?: number) {
  const c = ctx!
  const o = c.createOscillator(), g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, c.currentTime + at)
  if (to) o.frequency.exponentialRampToValueAtTime(to, c.currentTime + at + dur)
  g.gain.setValueAtTime(0.0001, c.currentTime + at)
  g.gain.exponentialRampToValueAtTime(gain, c.currentTime + at + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + dur)
  o.connect(g).connect(c.destination)
  o.start(c.currentTime + at)
  o.stop(c.currentTime + at + dur + 0.02)
}

export type Sfx = 'pop' | 'minus' | 'undo' | 'win'

/** Tiny synthesized sound effects, no audio files. Silent when muted. */
export function sfx(kind: Sfx) {
  if (!soundOn()) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    if (kind === 'pop') { blip(520, 0, 0.1, 'sine', 0.12, 980); blip(1040, 0.07, 0.12, 'triangle', 0.06) }
    else if (kind === 'minus') blip(320, 0, 0.18, 'sawtooth', 0.06, 160)
    else if (kind === 'undo') blip(700, 0, 0.12, 'sine', 0.08, 420)
    else [523, 659, 784, 1047, 1319].forEach((f, i) => blip(f, i * 0.09, 0.28, 'triangle', 0.1))
  } catch { /* audio unavailable */ }
}
