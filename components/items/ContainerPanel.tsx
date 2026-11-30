'use client'

import { useEffect, useRef, useState, useTransition, type CSSProperties } from 'react'
import { deleteItem, moveContents } from '@/app/actions/items'
import { AddItemForm } from './AddItemForm'
import type { Item } from '@/lib/types'

export type PanelItem = Pick<Item, 'id' | 'name' | 'quantity'> & { pending?: boolean }

type Props = {
  containerId: string
  containerLabel: string
  zoneName: string
  shelfName: string
  items: PanelItem[]
  /** Every other container in this zone, for the move destination list. */
  moveTargets: { id: string; label: string; shelfName: string }[]
  notionUrl?: string | null
  onClose?: () => void
}

/** Long enough for a row to collapse before it leaves the list. */
const ROW_EXIT_MS = 140

/**
 * Section 9.2. Bottom sheet on mobile, right rail on desktop, same component.
 */
export function ContainerPanel({
  containerId, containerLabel, zoneName, shelfName,
  items: initial, moveTargets, notionUrl, onClose,
}: Props) {
  const [items, setItems] = useState<PanelItem[]>(initial)
  const [moveOpen, setMoveOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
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

  // Re-sync when the server sends new data, for instance after a Realtime event
  // from the Notion pull worker. Adjusting state during render is React's own
  // recommended pattern for this; an effect would cause a cascading re-render.
  const [lastServerItems, setLastServerItems] = useState(initial)
  if (initial !== lastServerItems) {
    setLastServerItems(initial)
    setItems(initial)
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
    if (error) setNotice(error)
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
        kept.current.add(id)
        setLeaving((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
        setItems(snapshot)
        setNotice(res.error)
      }
    })
  }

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
        setNotice(res.error)
      } else {
        setNotice(`Moved ${res.data.moved} ${res.data.moved === 1 ? 'item' : 'items'}.`)
      }
    })
  }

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

      <ul className="mt-3 list-none p-0">
        {items.map((item, i) => (
          <li
            key={item.id}
            className="panel-row rule flex items-center justify-between gap-3 py-2 last:border-b-0"
            data-leaving={leaving.has(item.id)}
            data-fresh={Boolean(item.pending)}
            style={{ '--i': i, opacity: item.pending ? 0.55 : 1 } as CSSProperties}
          >
            <span className="min-w-0 truncate text-sm">{item.name}</span>
            <span className="flex shrink-0 items-center gap-3">
              <span className="mono muted text-xs">{item.quantity}</span>
              <button
                className="muted text-xs underline underline-offset-2"
                onClick={() => remove(item.id)}
                disabled={item.pending}
                aria-label={`Remove ${item.name}`}
              >
                Remove
              </button>
            </span>
          </li>
        ))}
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
          {moveTargets.length === 0 && (
            <p className="muted text-sm">No other container in this zone yet.</p>
          )}
          <ul className="list-none p-0">
            {moveTargets.map((t) => (
              <li key={t.id}>
                <button
                  className="w-full py-2 text-left text-sm"
                  onClick={() => doMove(t.id)}
                >
                  {t.label}
                  <span className="mono muted ml-2 text-xs">{t.shelfName}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {notice && (
        <p role="status" className="muted enter-fade mt-2 text-sm">{notice}</p>
      )}
    </aside>
  )
}
