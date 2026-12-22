'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { deleteItem, moveItem } from '@/app/actions/items'
import { ItemIcon } from '@/components/items/ItemIcon'
import { MovePicker } from '@/components/items/MovePicker'
import type { PanelItem } from '@/components/items/ContainerPanel'
import type { MoveTarget } from '@/lib/types'

type Props = {
  items: PanelItem[]
  targets: MoveTarget[]
  /** The item to show ready to place, when the link came from a search result. */
  openId: string | null
}

/**
 * Both actions refresh this page's data, so a placed or removed item leaves the
 * list when the server has confirmed it.
 */
export function UnplacedList({ items, targets, openId }: Props) {
  const [open, setOpen] = useState<string | null>(openId)
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ text: string; href?: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [, start] = useTransition()

  function run(item: PanelItem, action: () => Promise<{ ok: true } | { ok: false; error: string }>, done: typeof notice) {
    setError(null)
    setNotice(null)
    setBusy(item.id)
    start(async () => {
      const result = await action()
      setBusy(null)
      if (result.ok) setNotice(done)
      else setError(result.error)
    })
  }

  return (
    <>
      {items.length === 0 ? (
        <p className="muted text-sm">Every item has a place.</p>
      ) : targets.length === 0 ? (
        <p className="muted mb-3 text-sm">
          There are no boxes to put these in yet. <Link href="/setup/plan">Add a storage area</Link> first.
        </p>
      ) : (
        <p className="muted mb-3 text-sm">Pick a box for each one.</p>
      )}

      <ul className="list-none p-0">
        {items.map((item) => (
          <li key={item.id} className="rule py-2 last:border-b-0" style={{ opacity: busy === item.id ? 0.55 : 1 }}>
            <div className="flex items-center gap-2.5">
              <span className="item-icon"><ItemIcon item={item} /></span>
              <span className="min-w-0 flex-1 truncate text-sm">{item.name}</span>
              <span className="mono muted text-xs">{item.quantity}</span>
              {targets.length > 0 && (
                <button
                  className="btn"
                  onClick={() => setOpen((id) => (id === item.id ? null : item.id))}
                  disabled={busy === item.id}
                  aria-expanded={open === item.id}
                  aria-label={`Choose a place for ${item.name}`}
                >
                  Choose a place
                </button>
              )}
              <button
                className="btn"
                onClick={() => run(item, () => deleteItem({ id: item.id }), { text: `Removed ${item.name}.` })}
                disabled={busy === item.id}
                aria-label={`Remove ${item.name}`}
              >
                Remove
              </button>
            </div>
            {open === item.id && targets.length > 0 && (
              <div className="enter-banner mt-2">
                <MovePicker
                  targets={targets}
                  label={`Put ${item.name} in`}
                  disabled={busy === item.id}
                  onPick={(t) => run(item, () => moveItem({ id: item.id, containerId: t.id }), {
                    text: `Put ${item.name} in ${t.label}, ${t.zoneName}.`,
                    href: `/zone/${t.zoneId}?container=${t.id}`,
                  })}
                />
              </div>
            )}
          </li>
        ))}
      </ul>

      {notice && (
        <p role="status" className="muted enter-fade mt-3 text-sm">
          {notice.text} {notice.href && <Link href={notice.href}>Show it</Link>}
        </p>
      )}
      {error && <p role="alert" className="mt-3 text-sm" style={{ color: 'var(--err)' }}>{error}</p>}
    </>
  )
}
