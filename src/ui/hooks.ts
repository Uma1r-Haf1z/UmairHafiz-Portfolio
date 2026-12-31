import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { lockScroll, onFrame } from '../lib/walk'

/** Runs `fn` in the page's single animation loop. Write to refs in here, never to state every frame. */
export function useFrame(fn: (dt: number, time: number) => void, active = true) {
  const latest = useRef(fn)
  useEffect(() => { latest.current = fn })
  // A layout effect, so that it stops in the same moment React clears the refs `fn` writes to.
  useLayoutEffect(() => (active ? onFrame((dt, time) => latest.current(dt, time)) : undefined), [active])
}

export function useMedia(query: string) {
  const subscribe = useCallback((cb: () => void) => {
    const m = matchMedia(query)
    m.addEventListener('change', cb)
    return () => m.removeEventListener('change', cb)
  }, [query])
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches)
}

const locks = new Set<string>()
/** Several things can hold the scroll lock; the page scrolls again once all have let go. */
export function useScrollLock(key: string, active: boolean) {
  useEffect(() => {
    if (!active) return
    locks.add(key)
    lockScroll(true)
    return () => {
      locks.delete(key)
      if (!locks.size) lockScroll(false)
    }
  }, [key, active])
}

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean, onEscape: () => void) {
  const escape = useRef(onEscape)
  useEffect(() => { escape.current = onEscape })
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return escape.current()
      if (e.key !== 'Tab' || !ref.current) return
      const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null)
      if (!items.length) return
      const first = items[0], last = items[items.length - 1]
      const at = document.activeElement
      const outside = !ref.current.contains(at)
      if (e.shiftKey && (at === first || outside)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && (at === last || outside)) { e.preventDefault(); first.focus() }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [ref, active])
}

/** Returns [just copied, copy]. */
export function useCopy(text: string): [boolean, () => void] {
  const [copied, setCopied] = useState(false)
  const timer = useRef(0)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const area = document.createElement('textarea')
      area.value = text
      document.body.append(area)
      area.select()
      document.execCommand('copy')
      area.remove()
    }
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 2200)
  }
  return [copied, copy]
}
