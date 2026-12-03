import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Dialog({ title, close, children, className }: { title: string; close: () => void; children: ReactNode; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const element = dialog.current
    const original = document.activeElement instanceof HTMLElement ? document.activeElement : null
    element?.showModal()
    return () => {
      element?.close()
      original?.focus()
    }
  }, [])
  return <dialog className={className ? 'dialog ' + className : 'dialog'} ref={dialog} aria-labelledby={id}
    onCancel={event => { event.preventDefault(); close() }}>
    <header className="dialog-header">
      <h2 id={id}>{title}</h2>
      <button type="button" className="icon-button quiet" aria-label="Close dialog" onClick={close}><X size={20} /></button>
    </header>
    {children}
  </dialog>
}
