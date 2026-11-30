'use client'

import { createPortal } from 'react-dom'
import { ItemIcon } from './ItemIcon'
import type { ItemDrag } from './useItemDrag'

/**
 * The card that follows the pointer during a drag. It says where the item will
 * land, so a drop is never a guess. The drag hook moves it by writing its
 * transform directly, so this only re-renders when the target changes.
 */
export function DragGhost({ drag }: { drag: ItemDrag }) {
  const { active, ghostRef } = drag
  if (!active || typeof document === 'undefined') return null
  return createPortal(
    <div ref={ghostRef} className="drag-ghost" aria-hidden="true">
      <div className="drag-ghost-card" data-over={Boolean(active.overId)}>
        <ItemIcon item={active.payload} size={20} />
        <span className="min-w-0">
          <span className="block truncate text-sm">{active.payload.name}</span>
          <span className="mono muted block truncate text-[11px]">
            {active.overLabel ? `Drop in ${active.overLabel}` : 'Drag onto a box'}
          </span>
        </span>
      </div>
    </div>,
    document.body,
  )
}
