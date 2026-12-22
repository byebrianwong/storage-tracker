'use client'

import {
  useEffect, useImperativeHandle, useRef, useState, useTransition,
  type CSSProperties, type Ref,
} from 'react'
import { AddItemForm } from './AddItemForm'
import { ItemEditor, type ItemDetails } from './ItemEditor'
import { ItemIcon } from './ItemIcon'
import { MovePicker } from './MovePicker'
import { useItemActions } from './actions'
import type { ItemDrag } from './useItemDrag'
import type { Item, MoveTarget } from '@/lib/types'

export type PanelItem = Pick<Item, 'id' | 'name' | 'quantity'>
  & Partial<Pick<Item, 'category' | 'tags' | 'notes'>>
  & { pending?: boolean }

/** One item changing container, reported so the page can update its counts. */
export type ItemMove = { item: PanelItem; from: string; to: string }

/** What the page can ask the panel to do. */
export type ContainerPanelHandle = {
  /** Move one item out of this container, as if its Move button was used. */
  moveOut: (itemId: string, to: string) => void
}

type Props = {
  ref?: Ref<ContainerPanelHandle>
  containerId: string
  containerLabel: string
  zoneId: string
  zoneName: string
  shelfName: string
  items: PanelItem[]
  /** Every other container in the house, for the move destination list. */
  moveTargets: MoveTarget[]
  notionUrl?: string | null
  onClose?: () => void
  /** Makes each row draggable onto a container in the elevation. */
  drag?: ItemDrag
  /**
   * Called the moment an item leaves or comes back, before the server answers,
   * and again in reverse if the server refuses.
   */
  onMove?: (move: ItemMove) => void
  /** Called once the server has saved an edit or a removal. */
  onChanged?: () => void
}

type Notice = { text: string; undo?: () => void }

/** Long enough for a row to collapse before it leaves the list. */
const ROW_EXIT_MS = 140

/**
 * Rows on their way out stay in the list until their collapse has played,
 * even when fresh data from the page no longer has them. Without this, a
 * refresh that lands mid animation would snap the row away.
 */
function keepLeaving(next: PanelItem[], current: PanelItem[], leaving: ReadonlySet<string>) {
  const out = [...next]
  current.forEach((item, i) => {
    if (leaving.has(item.id) && !next.some((n) => n.id === item.id)) {
      out.splice(Math.min(i, out.length), 0, item)
    }
  })
  return out
}

/**
 * Section 9.2. Bottom sheet on mobile, right rail on desktop, same component.
 */
export function ContainerPanel({
  ref, containerId, containerLabel, zoneId, zoneName, shelfName,
  items: initial, moveTargets, notionUrl, onClose, drag, onMove, onChanged,
}: Props) {
  const { deleteItem, moveContents, moveItem } = useItemActions()
  const [items, setItems] = useState<PanelItem[]>(initial)
  const [moveOpen, setMoveOpen] = useState(false)
  /** The row whose own Move list is open, if any. */
  const [movingId, setMovingId] = useState<string | null>(null)
  /** The row whose edit form is open, if any. */
  const [editingId, setEditingId] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [, start] = useTransition()
  /*
    Rows on their way out. They stay in the list, marked, for as long as the
    collapse animation takes, so the list closes up behind them instead of
    snapping shut. The request goes out immediately either way — the animation
    never delays the write.
  */
  const [leaving, setLeaving] = useState<ReadonlySet<string>>(new Set())
  /*
    A delete the server refused, whose row is therefore staying. The commit
    below is a timeout, so it needs somewhere to look to find out the row came
    back while it was waiting.
  */
  const kept = useRef(new Set<string>())
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  /** Takes the marked rows out once their collapse has played. */
  function commitLeaving(ids: string[]) {
    timers.current.push(setTimeout(() => {
      const going = ids.filter((id) => !kept.current.delete(id))
      setItems((prev) => prev.filter((i) => !going.includes(i.id)))
      setLeaving((prev) => {
        const next = new Set(prev)
        for (const id of ids) next.delete(id)
        return next
      })
    }, ROW_EXIT_MS))
  }

  function unmarkLeaving(ids: string[]) {
    for (const id of ids) kept.current.add(id)
    setLeaving((prev) => {
      const next = new Set(prev)
      for (const id of ids) next.delete(id)
      return next
    })
  }

  // Re-sync when the server sends new data, for instance after a Realtime event
  // from the Notion pull worker. Adjusting state during render is React's own
  // recommended pattern for this; an effect would cause a cascading re-render.
  const [lastServerItems, setLastServerItems] = useState(initial)
  if (initial !== lastServerItems) {
    setLastServerItems(initial)
    setItems(keepLeaving(initial, items, leaving))
  }

  function optimisticAdd(name: string) {
    const tempId = `temp-${Math.random().toString(36).slice(2)}`
    setItems((prev) => [...prev, { id: tempId, name, quantity: 1, pending: true }])
    return tempId
  }

  function settleAdd(tempId: string, realId: string | null, error?: string) {
    setItems((prev) => realId
      ? prev.map((i) => (i.id === tempId ? { ...i, id: realId, pending: false } : i))
      // Section 9.3: server rejected it, roll back and show the reason inline.
      : prev.filter((i) => i.id !== tempId))
    if (error) setNotice({ text: error })
  }

  function remove(id: string) {
    const snapshot = items
    setLeaving((prev) => new Set(prev).add(id))
    commitLeaving([id])
    start(async () => {
      const res = await deleteItem({ id })
      if (!res.ok) {
        /*
          Section 9.3: roll back and say why. Which of the two needs doing
          depends on whether the server answered before or after the collapse
          finished, so do both — kept cancels a commit still to come, and the
          snapshot puts the row back if one already ran.
        */
        unmarkLeaving([id])
        setItems(snapshot)
        setNotice({ text: res.error })
        return
      }
      onChanged?.()
    })
  }

  function applyEdit(id: string, details: ItemDetails) {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...details } : i)))
    setEditingId(null)
    onChanged?.()
  }

  /** "Bin A1", or "Bin A1 in Pantry" when that is a different storage area. */
  function labelFor(id: string) {
    const target = moveTargets.find((t) => t.id === id)
    if (!target) return 'that container'
    return target.zoneId === zoneId ? target.label : `${target.label} in ${target.zoneName}`
  }

  /** Moves one item to another container. Drag, drop and the Move list all end here. */
  function moveOne(item: PanelItem, to: string) {
    if (to === containerId || item.pending || leaving.has(item.id)) return
    const snapshot = items
    setMovingId(null)
    setLeaving((prev) => new Set(prev).add(item.id))
    commitLeaving([item.id])
    onMove?.({ item, from: containerId, to })
    start(async () => {
      const res = await moveItem({ id: item.id, containerId: to })
      if (!res.ok) {
        unmarkLeaving([item.id])
        setItems(snapshot)
        onMove?.({ item, from: to, to: containerId })
        setNotice({ text: res.error })
        return
      }
      setNotice({
        text: `Moved ${item.name} to ${labelFor(to)}.`,
        undo: () => undoMove(item, to),
      })
    })
  }

  /** Brings a moved item back. The page puts it back in the list through onMove. */
  function undoMove(item: PanelItem, from: string) {
    setNotice(null)
    onMove?.({ item, from, to: containerId })
    start(async () => {
      const res = await moveItem({ id: item.id, containerId })
      if (!res.ok) {
        onMove?.({ item, from: containerId, to: from })
        setNotice({ text: res.error })
      }
    })
  }

  // The latest list, for calls that arrive from outside a render.
  const itemsRef = useRef(items)
  useEffect(() => { itemsRef.current = items })
  const moveOneRef = useRef(moveOne)
  useEffect(() => { moveOneRef.current = moveOne })

  useImperativeHandle(ref, () => ({
    moveOut(itemId, to) {
      const item = itemsRef.current.find((i) => i.id === itemId)
      if (item) moveOneRef.current(item, to)
    },
  }), [])

  function doMove(to: string) {
    setMoveOpen(false)
    const snapshot = items
    const ids = snapshot.map((i) => i.id)
    // The whole box empties out row by row rather than blanking at once.
    setLeaving(new Set(ids))
    commitLeaving(ids)
    start(async () => {
      const res = await moveContents({ from: containerId, to })
      if (!res.ok) {
        for (const id of ids) kept.current.add(id)
        setLeaving(new Set())
        setItems(snapshot)
        setNotice({ text: res.error })
      } else {
        for (const item of snapshot) onMove?.({ item, from: containerId, to })
        setNotice({ text: `Moved ${res.data.moved} ${res.data.moved === 1 ? 'item' : 'items'} to ${labelFor(to)}.` })
      }
    })
  }

  const draggingId = drag?.active?.payload.id ?? null
  // A drag can only end on a box that is on screen, which means this zone.
  const canDrop = moveTargets.some((t) => t.zoneId === zoneId)

  return (
    <aside
      className="surface p-4"
      aria-label={`Contents of ${containerLabel}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="zonename truncate">{containerLabel}</h2>
          <p className="mono muted mt-0.5 text-xs">
            {zoneName} / {shelfName}
          </p>
        </div>
        {onClose && (
          <button className="btn shrink-0 px-3" onClick={onClose} aria-label="Close panel">✕</button>
        )}
      </div>

      {drag && items.length > leaving.size && canDrop && (
        <p className="muted mt-2 text-xs">Drag an item onto another box to move it.</p>
      )}

      <ul className="mt-2 list-none p-0">
        {items.map((item, i) => {
          const canDrag = Boolean(drag) && !item.pending && canDrop && editingId !== item.id
          return (
            <li
              key={item.id}
              className="panel-row rule py-1.5 last:border-b-0"
              data-leaving={leaving.has(item.id)}
              data-fresh={Boolean(item.pending)}
              data-draggable={canDrag}
              data-dragging={item.id === draggingId}
              style={{ '--i': i, opacity: item.pending ? 0.55 : 1 } as CSSProperties}
              {...(canDrag && drag ? drag.bind({ ...item, from: containerId }) : {})}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="item-icon"
                  data-drag-handle={canDrag || undefined}
                  title={canDrag ? 'Drag to move' : undefined}
                >
                  <ItemIcon item={item} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm">{item.name}</span>
                    <span className="mono muted shrink-0 text-xs">{item.quantity}</span>
                  </span>
                  <span className="flex items-center gap-4">
                    <button
                      className="muted py-1 text-xs underline underline-offset-2"
                      onClick={() => { setMovingId(null); setEditingId((id) => (id === item.id ? null : item.id)) }}
                      disabled={item.pending}
                      aria-expanded={editingId === item.id}
                      aria-label={`Edit ${item.name}`}
                    >
                      Edit
                    </button>
                    {moveTargets.length > 0 && (
                      <button
                        className="muted py-1 text-xs underline underline-offset-2"
                        onClick={() => { setEditingId(null); setMovingId((id) => (id === item.id ? null : item.id)) }}
                        disabled={item.pending}
                        aria-expanded={movingId === item.id}
                        aria-label={`Move ${item.name}`}
                      >
                        Move
                      </button>
                    )}
                    <button
                      className="muted py-1 text-xs underline underline-offset-2"
                      onClick={() => remove(item.id)}
                      disabled={item.pending}
                      aria-label={`Remove ${item.name}`}
                    >
                      Remove
                    </button>
                  </span>
                </span>
              </div>

              {editingId === item.id && (
                <ItemEditor
                  item={item}
                  onSaved={(details) => applyEdit(item.id, details)}
                  onCancel={() => setEditingId(null)}
                />
              )}

              {movingId === item.id && (
                <div className="enter-banner mt-1.5 pb-1">
                  <MovePicker
                    targets={moveTargets}
                    zoneId={zoneId}
                    label={`Move ${item.name} to`}
                    onPick={(t) => moveOne(item, t.id)}
                  />
                </div>
              )}
            </li>
          )
        })}
        {items.length === leaving.size && (
          <li className="muted py-2 text-sm">Nothing logged here yet. Add the first item.</li>
        )}
      </ul>

      <AddItemForm
        containerId={containerId}
        onOptimistic={optimisticAdd}
        onSettled={settleAdd}
      />

      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn" onClick={() => setMoveOpen((v) => !v)} aria-expanded={moveOpen}>
          Move contents
        </button>
        {notionUrl && (
          <a className="btn" href={notionUrl} target="_blank" rel="noreferrer noopener">
            Open in Notion
          </a>
        )}
      </div>

      {moveOpen && (
        <div className="surface enter-banner mt-2 p-2">
          <p className="eyebrow mb-2">Move everything to</p>
          <MovePicker
            targets={moveTargets}
            zoneId={zoneId}
            label="Move everything to"
            onPick={(t) => doMove(t.id)}
          />
        </div>
      )}

      {notice && (
        <p role="status" className="muted enter-fade mt-2 flex items-center gap-2 text-sm">
          <span className="min-w-0">{notice.text}</span>
          {notice.undo && (
            <button className="shrink-0 underline underline-offset-2" onClick={notice.undo}>
              Undo
            </button>
          )}
        </p>
      )}
    </aside>
  )
}
