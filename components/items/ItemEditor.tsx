'use client'

import { useId, useState, useTransition } from 'react'
import { useItemActions } from './actions'
import type { Item } from '@/lib/types'

export type ItemDetails = Pick<Item, 'name' | 'quantity' | 'category' | 'tags' | 'notes'>

type Props = {
  item: { id: string } & Pick<ItemDetails, 'name' | 'quantity'> & Partial<ItemDetails>
  onSaved: (details: ItemDetails) => void
  onCancel: () => void
}

/** Change an item's name, quantity, category, tags and notes. */
export function ItemEditor({ item, onSaved, onCancel }: Props) {
  const { updateItem } = useItemActions()
  const ids = useId()
  const [name, setName] = useState(item.name)
  const [quantity, setQuantity] = useState(String(item.quantity))
  const [category, setCategory] = useState(item.category ?? '')
  const [tags, setTags] = useState((item.tags ?? []).join(', '))
  const [notes, setNotes] = useState(item.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, start] = useTransition()

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const details: ItemDetails = {
      name: name.trim(),
      quantity: Number(quantity),
      category: category.trim() || null,
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      notes: notes.trim() || null,
    }
    setError(null)
    start(async () => {
      const result = await updateItem({ id: item.id, ...details })
      if (result.ok) onSaved(details)
      else setError(result.error)
    })
  }

  return (
    <form
      data-no-drag
      className="enter-banner mt-2 grid gap-2 pb-2"
      aria-label={`Edit ${item.name}`}
      onSubmit={submit}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { e.stopPropagation(); onCancel() }
      }}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_84px] gap-2">
        <div>
          <label className="eyebrow" htmlFor={`${ids}-name`}>Name</label>
          <input id={`${ids}-name`} className="field mt-1" value={name} onChange={(e) => setName(e.target.value)}
                 maxLength={200} autoComplete="off" autoFocus required />
        </div>
        <div>
          <label className="eyebrow" htmlFor={`${ids}-quantity`}>Quantity</label>
          <input id={`${ids}-quantity`} className="field mono mt-1" type="number" inputMode="numeric"
                 min={0} max={9999} step={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
        </div>
      </div>
      <div>
        <label className="eyebrow" htmlFor={`${ids}-category`}>Category</label>
        <input id={`${ids}-category`} className="field mt-1" value={category} maxLength={80}
               onChange={(e) => setCategory(e.target.value)} placeholder="For example Camping" />
      </div>
      <div>
        <label className="eyebrow" htmlFor={`${ids}-tags`}>Tags</label>
        <input id={`${ids}-tags`} className="field mt-1" value={tags}
               onChange={(e) => setTags(e.target.value)} placeholder="Comma separated" />
      </div>
      <div>
        <label className="eyebrow" htmlFor={`${ids}-notes`}>Notes</label>
        <textarea id={`${ids}-notes`} className="field mt-1" rows={2} value={notes} maxLength={2000}
                  onChange={(e) => setNotes(e.target.value)} />
      </div>
      <div className="flex gap-2">
        <button type="submit" className="btn primary" disabled={saving || !name.trim()}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button type="button" className="btn" onClick={onCancel} disabled={saving}>Cancel</button>
      </div>
      {error && <p role="alert" className="text-sm" style={{ color: 'var(--err)' }}>{error}</p>}
    </form>
  )
}
