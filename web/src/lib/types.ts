export type Kid = {
  id: number; name: string; emoji: string; color: string
  goal: number; reward: string; points: number; sort: number
}
export type Behavior = { id: number; title: string; emoji: string; points: number; sort: number }
export type LogEntry = {
  id: number; kid_id: number; kid_name: string; title: string
  delta: number; kind: 'award' | 'manual' | 'redeem'; ts: number; undone: number
}
export type AppState = { title: string; kids: Kid[]; behaviors: Behavior[]; log: LogEntry[] }
export type Status = { setup: boolean; authed: boolean; canSetup: boolean }
