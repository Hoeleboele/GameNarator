import { useEffect, useRef, useSyncExternalStore } from 'react'
import { kokoro } from '../narration/kokoro'

export function useKokoro() {
  useSyncExternalStore(kokoro.subscribe, () => kokoro.version)
  return { status: kokoro.status, progress: kokoro.progress, error: kokoro.error, downloaded: kokoro.downloaded, supported: kokoro.supported }
}

/** Long press (touch / mouse hold). Returns props to spread onto an element. */
export function useLongPress(onLongPress: () => void, ms = 500) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const fired = useRef(false)
  const start = useRef<{ x: number; y: number } | null>(null)
  const cb = useRef(onLongPress)
  cb.current = onLongPress

  const clear = () => {
    clearTimeout(timer.current)
    start.current = null
  }

  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      fired.current = false
      start.current = { x: e.clientX, y: e.clientY }
      timer.current = setTimeout(() => {
        fired.current = true
        navigator.vibrate?.(15)
        cb.current()
      }, ms)
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) clear()
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onPointerLeave: clear,
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault()
      if (!fired.current) cb.current()
    },
    /** Call from onClick to swallow the click that follows a long press. */
    consumeClick: () => {
      const was = fired.current
      fired.current = false
      return was
    },
  }
}

/** Horizontal swipe detection for touch navigation. */
export function useSwipe(onLeft?: () => void, onRight?: () => void, threshold = 70) {
  const start = useRef<{ x: number; y: number } | null>(null)
  return {
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.touches[0]
      start.current = { x: t.clientX, y: t.clientY }
    },
    onTouchEnd: (e: React.TouchEvent) => {
      if (!start.current) return
      const t = e.changedTouches[0]
      const dx = t.clientX - start.current.x
      const dy = t.clientY - start.current.y
      start.current = null
      if (Math.abs(dx) < threshold || Math.abs(dx) < Math.abs(dy) * 1.5) return
      if (dx < 0) onLeft?.()
      else onRight?.()
    },
  }
}

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · Card Flavor Narrator` : 'Card Flavor Narrator'
  }, [title])
}

export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => matchMedia(query).matches,
  )
}
