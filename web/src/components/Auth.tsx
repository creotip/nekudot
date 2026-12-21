import { useState } from 'react'
import { motion } from 'motion/react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'
import { useApp } from '@/lib/store'
import { ToyButton } from './Toy'

export function Auth() {
  const { status, refresh, mutate } = useApp()
  const first = !status!.setup
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    await mutate(async () => { await api('POST', first ? '/api/setup' : '/api/login', { passcode: pass }); await refresh() })
    setBusy(false)
  }
  const blocked = first && !status!.canSetup

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <motion.div initial={{ y: -80, scale: 0.4, rotate: -25, opacity: 0 }} animate={{ y: 0, scale: 1, rotate: -6, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 220, damping: 11 }}
        className="toy mx-auto mb-6 grid size-28 place-items-center rounded-full bg-sun text-6xl">
        🎲
      </motion.div>
      <h1 className="text-center text-6xl">{first ? 'מתחילים' : 'נקודות'}</h1>
      <p className="mb-6 mt-1 text-center text-muted-foreground">
        {first ? 'בחרו קוד כניסה. אתם ובן/בת הזוג תשתמשו בו בכל מכשיר.' : 'הכניסו את קוד המשפחה'}
      </p>
      {blocked ? (
        <p className="toy-sm rounded-2xl bg-card p-4 text-center">את ההגדרה הראשונה עושים מהמק עצמו, בכתובת <span className="num font-bold">localhost:3410</span>.</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pass">{first ? 'קוד חדש (6 תווים לפחות)' : 'קוד כניסה'}</Label>
            <Input id="pass" type="password" value={pass} autoFocus onChange={(e) => setPass(e.target.value)} autoComplete={first ? 'new-password' : 'current-password'} className="h-14 rounded-2xl border-2 border-line bg-card text-center text-xl" />
          </div>
          <ToyButton type="submit" size="lg" disabled={busy || pass.length < 1} className="w-full">{first ? 'שמירה והתחלה' : 'כניסה'}</ToyButton>
        </form>
      )}
    </main>
  )
}
