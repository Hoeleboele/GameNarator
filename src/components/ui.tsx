import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Info, TriangleAlert, X } from 'lucide-react'
import { useUI } from '../store/ui'

/* ---------- Sheet / dialog ---------- */

interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
}

export function Sheet({ open, onClose, title, children, footer }: SheetProps) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
        if (!f.length) return
        const first = f[0]
        const last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    const t = setTimeout(() => ref.current?.querySelector<HTMLElement>('[data-autofocus], input, textarea, select, button')?.focus(), 60)
    return () => {
      document.removeEventListener('keydown', onKey)
      clearTimeout(t)
      prev?.focus?.()
    }
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
          <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="panel relative flex max-h-[90dvh] w-full flex-col rounded-b-none md:max-w-lg md:rounded-b-2xl"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
          >
            <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-3">
              <h2 id={titleId} className="h-display text-lg">
                {title}
              </h2>
              <button className="icon-btn -mr-2" aria-label="Close" onClick={onClose}>
                <X size={20} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
            {footer && <div className="safe-b flex gap-3 border-t border-line px-5 py-3">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

/** Global confirm dialog, action menu and toasts, driven by the UI store. */
export function GlobalOverlays() {
  const confirmState = useUI((s) => s.confirmState)
  const closeConfirm = useUI((s) => s.closeConfirm)
  const menu = useUI((s) => s.menu)
  const closeMenu = useUI((s) => s.closeMenu)
  const toasts = useUI((s) => s.toasts)
  const dismiss = useUI((s) => s.dismissToast)
  // Keep content visible while the sheet animates out.
  const [lastMenu, setLastMenu] = useState(menu)
  useEffect(() => {
    if (menu) setLastMenu(menu)
  }, [menu])
  const shown = menu ?? lastMenu

  return (
    <>
      <Sheet
        open={!!confirmState}
        onClose={() => closeConfirm(false)}
        title={confirmState?.title ?? ''}
        footer={
          <>
            <button className="btn-ghost flex-1" onClick={() => closeConfirm(false)}>
              Cancel
            </button>
            <button className={`${confirmState?.danger ? 'btn-danger' : 'btn-primary'} flex-1`} onClick={() => closeConfirm(true)}>
              {confirmState?.confirmLabel ?? 'Confirm'}
            </button>
          </>
        }
      >
        {confirmState?.message && <p className="text-muted">{confirmState.message}</p>}
      </Sheet>

      <Sheet open={!!menu} onClose={closeMenu} title={shown?.title ?? ''}>
        {shown?.subtitle && <p className="-mt-2 mb-3 text-sm text-muted">{shown.subtitle}</p>}
        <ul className="-mx-2 flex flex-col">
          {shown?.items.map((item) => (
            <li key={item.label}>
              <button
                className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left font-medium hover:bg-surface2 ${item.danger ? 'text-danger' : ''}`}
                onClick={() => {
                  closeMenu()
                  item.onSelect()
                }}
              >
                <span className="text-muted">{item.icon}</span>
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 p-3 safe-t" role="status" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.button
              key={t.id}
              layout
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              onClick={() => dismiss(t.id)}
              className="panel pointer-events-auto flex max-w-md items-center gap-2 px-4 py-3 text-left text-sm font-medium"
            >
              {t.tone === 'success' ? <Check size={18} className="shrink-0 text-gold" /> : t.tone === 'error' ? <TriangleAlert size={18} className="shrink-0 text-danger" /> : <Info size={18} className="shrink-0 text-accent" />}
              {t.message}
            </motion.button>
          ))}
        </AnimatePresence>
      </div>
    </>
  )
}

/* ---------- Small building blocks ---------- */

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="h-display gold-text text-2xl sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function EmptyState({ icon, title, message, action }: { icon: ReactNode; title: string; message?: string; action?: ReactNode }) {
  return (
    <div className="panel flex flex-col items-center gap-3 px-6 py-10 text-center">
      <div className="text-gold">{icon}</div>
      <h2 className="h-display text-lg">{title}</h2>
      {message && <p className="max-w-sm text-sm text-muted">{message}</p>}
      {action}
    </div>
  )
}

export function ProgressBar({ value, label, onSeek }: { value: number; label: string; onSeek?: (v: number) => void }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100)
  if (onSeek) {
    return (
      <input type="range" min={0} max={100} value={pct} aria-label={label} onChange={(e) => onSeek(Number(e.target.value) / 100)} className="h-5 w-full cursor-pointer accent-[var(--gold)]" />
    )
  }
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-1.5 w-full overflow-hidden rounded-full bg-surface2">
      <div className="h-full rounded-full bg-gold transition-[width] duration-300" style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4 py-1">
      <span>
        <span className="block font-medium">{label}</span>
        {description && <span className="block text-sm text-muted">{description}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span className="relative h-7 w-12 shrink-0 rounded-full bg-surface2 ring-1 ring-line transition peer-checked:bg-accent peer-focus-visible:outline-3 peer-focus-visible:outline-accent after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-ink after:transition peer-checked:after:translate-x-5 peer-checked:after:bg-accent-ink" />
    </label>
  )
}

export function SliderField({ label, value, min, max, step, onChange, format }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  const id = useId()
  return (
    <div className="py-1">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <span className="text-sm tabular-nums text-muted">{format ? format(value) : value}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-11 w-full cursor-pointer accent-[var(--accent)]" />
    </div>
  )
}

export function TagInput({ tags, onChange }: { tags: string[]; onChange: (t: string[]) => void }) {
  const [text, setText] = useState('')
  const add = (raw: string) => {
    const parts = raw.split(',').map((t) => t.trim()).filter(Boolean)
    if (!parts.length) return
    const next = [...tags]
    for (const p of parts) if (!next.some((t) => t.toLowerCase() === p.toLowerCase())) next.push(p)
    onChange(next)
    setText('')
  }
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-2">
        {tags.map((t) => (
          <span key={t} className="chip pr-1">
            #{t}
            <button type="button" aria-label={`Remove tag ${t}`} className="inline-flex size-6 items-center justify-center rounded-full hover:bg-line" onClick={() => onChange(tags.filter((x) => x !== t))}>
              <X size={14} />
            </button>
          </span>
        ))}
      </div>
      <input
        className="input"
        value={text}
        placeholder="Add tags (press Enter or comma)"
        aria-label="Add tag"
        enterKeyHint="done"
        onChange={(e) => (e.target.value.includes(',') ? add(e.target.value) : setText(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            add(text)
          } else if (e.key === 'Backspace' && !text && tags.length) onChange(tags.slice(0, -1))
        }}
        onBlur={() => add(text)}
      />
    </div>
  )
}
