'use client'

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

/** What is being dragged: one item, and the container it is leaving. */
export type DragPayload = {
  id: string
  name: string
  category?: string | null
  tags?: string[] | null
  quantity?: number
  /** The container the item is in now. Dropping back on it does nothing. */
  from: string
}

export type ActiveDrag = {
  payload: DragPayload
  /** The container under the pointer, if it is a valid place to drop. */
  overId: string | null
  overLabel: string | null
}

type Pending = {
  payload: DragPayload
  pointerId: number
  startX: number
  startY: number
  /** Touch on the row body waits for a long press, so a swipe still scrolls. */
  waitForHold: boolean
  holdTimer: ReturnType<typeof setTimeout> | null
}

/** How far a mouse or a touch on the handle moves before a drag starts. */
const START_PX = 5
/** How far a finger may wander during a long press before it counts as a scroll. */
const HOLD_SLOP_PX = 8
const HOLD_MS = 260
/** Distance from the top or bottom of the window where the page scrolls by itself. */
const EDGE_PX = 56
const EDGE_SPEED = 14
/** Room the ghost card needs to the right of the pointer before it flips left. */
const GHOST_ROOM_PX = 270

/**
 * Drag an item onto a container.
 *
 * Built on pointer events, so one code path covers mouse, touch and pen. The
 * native HTML drag and drop API was not used because it does nothing on most
 * phones, and this app is mostly used on a phone in front of a closet.
 *
 * How a drag starts:
 * - Mouse or pen: press and move a few pixels.
 * - Touch on an element marked `data-drag-handle` (the item icon): press and
 *   move. The handle has `touch-action: none`, so the browser does not scroll.
 * - Touch anywhere else on the item: press and hold briefly. A quick swipe is
 *   left alone so the list still scrolls.
 *
 * Drop targets are any element with `data-drop-id` (the container id) and,
 * optionally, `data-drop-label`. The hook finds them by hit testing, so the
 * targets can live in a different component from the items. While a target
 * is under the pointer it carries `data-drop-over="true"` for CSS.
 *
 * The ghost that follows the pointer is moved by writing its style directly,
 * not through React state, so a drag does not re-render the page on every
 * pointer move. React state changes only when the drag starts, ends, or moves
 * onto a different target.
 */
export function useItemDrag({ onDrop }: { onDrop: (payload: DragPayload, to: string) => void }) {
  const [active, setActive] = useState<ActiveDrag | null>(null)
  const ghostRef = useRef<HTMLDivElement | null>(null)

  const pending = useRef<Pending | null>(null)
  const dragging = useRef<DragPayload | null>(null)
  const overEl = useRef<Element | null>(null)
  const pointer = useRef({ x: 0, y: 0 })
  const scrollFrame = useRef<number | null>(null)
  const cleanup = useRef<(() => void) | null>(null)
  const onDropRef = useRef(onDrop)
  useEffect(() => { onDropRef.current = onDrop })

  const placeGhost = useCallback(() => {
    const ghost = ghostRef.current
    if (!ghost) return
    const { x, y } = pointer.current
    ghost.style.transform = `translate3d(${x}px, ${y}px, 0)`
    // Near the right edge the card goes to the left of the pointer instead.
    ghost.dataset.flip = String(x > window.innerWidth - GHOST_ROOM_PX)
  }, [])

  const setOver = useCallback((el: Element | null) => {
    if (el === overEl.current) return
    overEl.current?.removeAttribute('data-drop-over')
    overEl.current = el
    el?.setAttribute('data-drop-over', 'true')
    const payload = dragging.current
    if (!payload) return
    setActive({
      payload,
      overId: el?.getAttribute('data-drop-id') ?? null,
      overLabel: el?.getAttribute('data-drop-label') ?? null,
    })
  }, [])

  const hitTest = useCallback(() => {
    const payload = dragging.current
    if (!payload) return
    const { x, y } = pointer.current
    const target = document.elementFromPoint(x, y)?.closest('[data-drop-id]') ?? null
    // The container the item already lives in is not a destination.
    setOver(target && target.getAttribute('data-drop-id') !== payload.from ? target : null)
  }, [setOver])

  /** Scrolls the window while the pointer rests near its top or bottom edge. */
  const edgeScroll = useCallback(() => {
    const step = () => {
      scrollFrame.current = null
      if (!dragging.current) return
      const { y } = pointer.current
      const h = window.innerHeight
      const dy = y < EDGE_PX ? -EDGE_SPEED * (1 - y / EDGE_PX)
        : y > h - EDGE_PX ? EDGE_SPEED * (1 - (h - y) / EDGE_PX)
          : 0
      if (dy === 0) return
      window.scrollBy(0, dy)
      hitTest()
      scrollFrame.current = requestAnimationFrame(step)
    }
    step()
  }, [hitTest])

  const finish = useCallback((drop: boolean) => {
    const payload = dragging.current
    const target = overEl.current
    if (pending.current?.holdTimer) clearTimeout(pending.current.holdTimer)
    pending.current = null
    dragging.current = null
    setOver(null)
    if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current)
    scrollFrame.current = null
    cleanup.current?.()
    cleanup.current = null
    document.documentElement.removeAttribute('data-item-dragging')
    setActive(null)

    if (!payload) return
    // A drag ends with a pointerup, and the browser follows it with a click on
    // whatever is underneath. That click must not also select a box.
    const swallow = (e: Event) => { e.stopPropagation(); e.preventDefault() }
    window.addEventListener('click', swallow, { capture: true, once: true })
    setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0)

    const to = target?.getAttribute('data-drop-id')
    if (!drop || !target || !to || to === payload.from) return
    // The box that took the item flashes once, styled in globals.css.
    target.setAttribute('data-drop-landed', 'true')
    setTimeout(() => target.removeAttribute('data-drop-landed'), 600)
    onDropRef.current(payload, to)
  }, [setOver])

  const begin = useCallback(() => {
    const p = pending.current
    if (!p) return
    dragging.current = p.payload
    document.documentElement.setAttribute('data-item-dragging', 'true')
    setActive({ payload: p.payload, overId: null, overLabel: null })
    // A short buzz says the long press took, on phones that support it.
    if (p.waitForHold) navigator.vibrate?.(12)
    // The ghost mounts on the next render; place it once it exists.
    requestAnimationFrame(() => { placeGhost(); hitTest() })
  }, [placeGhost, hitTest])

  const bind = useCallback((payload: DragPayload) => ({
    onPointerDown(e: ReactPointerEvent<Element>) {
      if (e.button !== 0 || pending.current || dragging.current) return
      const el = e.target as Element
      // Buttons and fields inside a row keep working as they are.
      if (el.closest('button, a, input, select, textarea, [data-no-drag]')) return

      const onHandle = Boolean(el.closest('[data-drag-handle]'))
      const waitForHold = e.pointerType === 'touch' && !onHandle
      pending.current = {
        payload,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        waitForHold,
        holdTimer: waitForHold ? setTimeout(begin, HOLD_MS) : null,
      }
      pointer.current = { x: e.clientX, y: e.clientY }

      const move = (ev: PointerEvent) => {
        const p = pending.current
        if (!p || ev.pointerId !== p.pointerId) return
        pointer.current = { x: ev.clientX, y: ev.clientY }
        if (!dragging.current) {
          const dist = Math.hypot(ev.clientX - p.startX, ev.clientY - p.startY)
          if (p.waitForHold) {
            // Moved before the hold finished: this is a scroll, not a drag.
            if (dist > HOLD_SLOP_PX) finish(false)
            return
          }
          if (dist < START_PX) return
          begin()
          return
        }
        placeGhost()
        hitTest()
        if (scrollFrame.current === null) scrollFrame.current = requestAnimationFrame(edgeScroll)
      }
      const up = (ev: PointerEvent) => {
        if (ev.pointerId !== pending.current?.pointerId) return
        finish(true)
      }
      const cancel = (ev: PointerEvent) => {
        if (ev.pointerId !== pending.current?.pointerId) return
        finish(false)
      }
      // Once a touch drag is under way the page must not scroll under it.
      const blockScroll = (ev: TouchEvent) => { if (dragging.current) ev.preventDefault() }
      const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') finish(false) }
      // A long press would otherwise open the browser's own menu.
      const menu = (ev: Event) => { if (pending.current) ev.preventDefault() }

      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
      window.addEventListener('pointercancel', cancel)
      window.addEventListener('touchmove', blockScroll, { passive: false })
      window.addEventListener('keydown', key)
      window.addEventListener('contextmenu', menu)
      cleanup.current = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        window.removeEventListener('pointercancel', cancel)
        window.removeEventListener('touchmove', blockScroll)
        window.removeEventListener('keydown', key)
        window.removeEventListener('contextmenu', menu)
      }
    },
  }), [begin, finish, placeGhost, hitTest, edgeScroll])

  // Leaving the page mid drag must not leave listeners behind.
  useEffect(() => () => {
    if (pending.current?.holdTimer) clearTimeout(pending.current.holdTimer)
    cleanup.current?.()
    document.documentElement.removeAttribute('data-item-dragging')
  }, [])

  return { active, bind, ghostRef }
}

export type ItemDrag = ReturnType<typeof useItemDrag>
