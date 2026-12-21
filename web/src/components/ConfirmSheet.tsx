import { ToyButton } from './Toy'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'

export type ConfirmOpts = { title: string; body?: string; action: string; danger?: boolean }

export function ConfirmSheet({ pending, onResolve }: { pending: ConfirmOpts | null; onResolve: (v: boolean) => void }) {
  return (
    <Sheet open={!!pending} onOpenChange={(o) => !o && onResolve(false)}>
      <SheetContent side="bottom" showCloseButton={false} className="mx-auto max-w-lg rounded-t-[2rem] border-t-[3px]! border-line! px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6">
        <SheetHeader className="p-0 text-start">
          <SheetTitle className="font-display text-5xl font-normal">{pending?.title}</SheetTitle>
          {pending?.body && <SheetDescription className="text-base">{pending.body}</SheetDescription>}
        </SheetHeader>
        <SheetFooter className="mt-4 flex-col gap-2 p-0">
          <ToyButton tone={pending?.danger ? 'cherry' : 'sun'} size="lg" onClick={() => onResolve(true)}>{pending?.action}</ToyButton>
          <ToyButton tone="white" size="lg" onClick={() => onResolve(false)}>ביטול</ToyButton>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
