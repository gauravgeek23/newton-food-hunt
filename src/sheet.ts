import { useRef } from 'react'

export type Snap = 'low' | 'mid' | 'high'
export const phone = () => matchMedia('(max-width: 719px)').matches

/** Phone bottom sheet: follows the finger, then settles on the nearest of three heights, or the way it was flicked. */
export function useSheet(el: React.RefObject<HTMLElement | null>, snap: Snap, setSnap: (s: Snap) => void) {
  const g = useRef<{ id: number; y: number; from: number; t: number; moved: boolean }>(null)
  const order = ['high', 'mid', 'low'] as const
  const offset = (s: typeof snap) => { const h = el.current!.offsetHeight; return s === 'high' ? 0 : s === 'mid' ? h - innerHeight * 0.54 : h - 132 }
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (!phone() || g.current || (e.target as Element).closest('button,input')) return
      g.current = { id: e.pointerId, y: e.clientY, from: offset(snap), t: e.timeStamp, moved: false }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove: (e: React.PointerEvent) => {
      const s = g.current
      if (!s || s.id !== e.pointerId) return
      const y = s.from + e.clientY - s.y
      if (Math.abs(e.clientY - s.y) > 4) s.moved = true
      el.current!.style.transition = 'none'
      el.current!.style.transform = `translateY(${y < 0 ? y / 4 : y}px)`
    },
    onPointerUp: (e: React.PointerEvent) => {
      const s = g.current
      if (!s || s.id !== e.pointerId) return
      g.current = null
      const dy = e.clientY - s.y
      const speed = dy / Math.max(1, e.timeStamp - s.t)
      const y = s.from + dy
      const i = order.indexOf(snap)
      const next = !s.moved ? (snap === 'high' ? 'mid' : 'high')
        : Math.abs(speed) > 0.4 ? order[Math.min(2, Math.max(0, i + Math.sign(speed)))]
        : [...order].sort((a, b) => Math.abs(offset(a) - y) - Math.abs(offset(b) - y))[0]
      el.current!.style.transition = ''
      el.current!.style.transform = ''
      setSnap(next)
    },
    onPointerCancel: () => { g.current = null; if (el.current) { el.current.style.transition = ''; el.current.style.transform = '' } },
  }
}

export function useDismiss(el: React.RefObject<HTMLElement | null>, close: () => void) {
  const g = useRef<{ id: number; y: number; t: number }>(null)
  const reset = () => { if (el.current) { el.current.style.transition = ''; el.current.style.transform = '' } }
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (!phone() || g.current || (e.target as Element).closest('button')) return
      g.current = { id: e.pointerId, y: e.clientY, t: e.timeStamp }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (g.current?.id !== e.pointerId) return
      const dy = e.clientY - g.current.y
      el.current!.style.transition = 'none'
      el.current!.style.transform = `translateY(${dy < 0 ? dy / 5 : dy}px)`
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (g.current?.id !== e.pointerId) return
      const dy = e.clientY - g.current.y
      const speed = dy / Math.max(1, e.timeStamp - g.current.t)
      g.current = null
      if (dy > 110 || (dy > 20 && speed > 0.4)) close()
      else reset()
    },
    onPointerCancel: () => { g.current = null; reset() },
  }
}

