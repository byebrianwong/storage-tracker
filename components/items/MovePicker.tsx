'use client'

import { useId, useState } from 'react'
import type { MoveTarget } from '@/lib/types'

type Props = {
  /** Every box the item could go to. The one it is in now is left out. */
  targets: MoveTarget[]
  /** The storage area to list first. Without one, the first area in the list. */
  zoneId?: string
  onPick: (target: MoveTarget) => void
  /** Accessible name for the group of boxes, e.g. "Move Tent to". */
  label: string
  disabled?: boolean
}

/**
 * Where to move something: a storage area, then one of its boxes.
 *
 * Changing the area only changes which boxes are listed. Nothing moves until a
 * box is pressed, so going through the areas with the arrow keys is safe.
 */
export function MovePicker({ targets, zoneId, onPick, label, disabled }: Props) {
  const id = useId()
  const areas = [...new Map(targets.map((t) => [t.zoneId, t.zoneName])).entries()]
  const [picked, setPicked] = useState(zoneId)
  const area = areas.some(([key]) => key === picked) ? picked : areas[0]?.[0]

  if (areas.length === 0) return <p className="muted text-sm">There is no other box to move to yet.</p>

  return (
    <div className="grid gap-1.5" data-no-drag>
      {areas.length > 1 && (
        <div className="flex items-center gap-2">
          <label className="eyebrow shrink-0" htmlFor={id}>Storage area</label>
          <select
            id={id}
            className="field"
            style={{ fontSize: 16, padding: '6px 8px' }}
            value={area}
            onChange={(e) => setPicked(e.target.value)}
          >
            {areas.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </div>
      )}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {targets.filter((t) => t.zoneId === area).map((t) => (
          <button key={t.id} type="button" className="move-chip" disabled={disabled} onClick={() => onPick(t)}>
            {t.label}
            <span className="mono muted ml-1.5 text-[10px]">{t.shelfName}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
