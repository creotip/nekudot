import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { History as HistoryIcon, House, Settings as SettingsIcon } from 'lucide-react'
import { Toaster } from '@/components/ui/sonner'
import { useTheme } from '@/lib/theme'
import { AppProvider, useApp } from '@/lib/store'
import { Auth } from '@/components/Auth'
import { Home } from '@/components/Home'
import { History } from '@/components/History'
import { Settings } from '@/components/Settings'

type Tab = 'home' | 'history' | 'settings'
const TABS: { id: Tab; label: string; Icon: typeof House }[] = [
  { id: 'home', label: 'בית', Icon: House },
  { id: 'history', label: 'היסטוריה', Icon: HistoryIcon },
  { id: 'settings', label: 'הגדרות', Icon: SettingsIcon },
]

function Shell() {
  const { status, state } = useApp()
  const [tab, setTab] = useState<Tab>('home')
  useEffect(() => { if (state) document.title = state.title }, [state])

  if (!status || (status.authed && !state)) {
    return <div className="grid min-h-dvh place-items-center"><motion.span animate={{ y: [0, -18, 0] }} transition={{ repeat: Infinity, duration: 0.7, ease: 'easeOut' }} className="text-5xl">🎲</motion.span></div>
  }
  if (!status.authed) return <Auth />

  return (
    <div className="mx-auto max-w-lg px-4 pb-36 pt-[max(1rem,env(safe-area-inset-top))]">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16 }}>
          {tab === 'home' && <Home goSettings={() => setTab('settings')} />}
          {tab === 'history' && <History />}
          {tab === 'settings' && <Settings />}
        </motion.div>
      </AnimatePresence>

      <nav aria-label="ניווט ראשי" className="fixed inset-x-0 bottom-0 z-40 border-t-[3px] border-line bg-card pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-lg gap-2 px-3 pb-2 pt-2.5">
          {TABS.map(({ id, label, Icon }) => {
            const active = tab === id
            return (
              <button key={id} onClick={() => setTab(id)} aria-current={active ? 'page' : undefined}
                className="group flex flex-1 flex-col items-center gap-1 outline-none">
                <span className="relative grid h-9 w-16 place-items-center rounded-full group-focus-visible:ring-4 group-focus-visible:ring-ring/60">
                  {active && <motion.span layoutId="nav-blob" className="toy-sm absolute inset-0 rounded-full bg-sun" transition={{ type: 'spring', stiffness: 460, damping: 30 }} />}
                  <Icon className={`relative size-5 ${active ? 'text-[#14213d]' : 'text-muted-foreground'}`} strokeWidth={active ? 2.6 : 2} />
                </span>
                <span className={`text-xs font-bold ${active ? 'text-foreground' : 'text-muted-foreground'}`}>{label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

export default function App() {
  const { resolved } = useTheme()
  return (
    <AppProvider>
      <Shell />
      <Toaster theme={resolved} position="bottom-center" offset={{ bottom: 104 }} mobileOffset={{ bottom: 104 }} dir="rtl"
        toastOptions={{ classNames: { toast: '!rounded-2xl !font-sans !border-[2.5px] !border-[var(--line)] !shadow-[0_4px_0_var(--line)]' } }} />
    </AppProvider>
  )
}
