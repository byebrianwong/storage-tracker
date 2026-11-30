'use client'

import { useRef } from 'react'
import { SLOT_LINES, wallSlots } from '@/lib/closet/sides'
import type { ZoneSide } from '@/lib/types'

type Props = {
  /** In display order, see orderedSides. */
  sides: ZoneSide[]
  activeId: string
  onChange: (sideId: string) => void
  /** Item count per side id, shown on each tab. */
  counts?: Record<string, number>
  /** Sides holding a search hit, marked so the user knows where to look. */
  hitIds?: ReadonlySet<string>
  /** Accessible name, e.g. "Walls of Primary closet". */
  label: string
}

/**
 * Which wall of a closet the elevation shows.
 *
 * Tabs, plus a top-down sketch of the closet with the door at the bottom and
 * the wall being shown drawn heavy. In a walk-in "Left" and "Right" are easy to
 * mix up once you are standing inside; the sketch answers it at a glance.
 * Tapping a wall in the sketch switches to it too.
 */
export function SidePicker({ sides, activeId, onChange, counts, hitIds, label }: Props) {
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const slots = wallSlots(sides)

  function move(from: number, by: number) {
    const next = (from + by + sides.length) % sides.length
    onChange(sides[next].id)
    tabs.current[next]?.focus()
  }

  return (
    <div className="mb-2 flex items-center gap-3">
      <svg
        viewBox="-6 -6 52 52"
        width={44}
        height={44}
        className="sidekey shrink-0"
        role="img"
        aria-label={`Seen from above. Showing the ${sides.find((s) => s.id === activeId)?.name ?? ''} wall.`}
      >
        {/* The door side, open, so the sketch reads as a room you walk into. */}
        <line className="door" x1={12} y1={40} x2={28} y2={40} />
        {sides.map((side) => {
          const [x1, y1, x2, y2] = SLOT_LINES[slots[side.id] ?? 'back']
          return (
            <line
              key={side.id}
              className="wall"
              data-active={side.id === activeId}
              data-hit={hitIds?.has(side.id) ?? false}
              x1={x1 * 40} y1={y1 * 40} x2={x2 * 40} y2={y2 * 40}
              onClick={() => onChange(side.id)}
            />
          )
        })}
      </svg>

      <div role="tablist" aria-label={label} className="flex flex-wrap gap-1">
        {sides.map((side, i) => {
          const active = side.id === activeId
          const count = counts?.[side.id]
          return (
            <button
              key={side.id}
              ref={(el) => { tabs.current[i] = el }}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              className="sidetab btn"
              data-active={active}
              data-hit={hitIds?.has(side.id) ?? false}
              onClick={() => onChange(side.id)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') { e.preventDefault(); move(i, 1) }
                if (e.key === 'ArrowLeft') { e.preventDefault(); move(i, -1) }
              }}
            >
              {side.name}
              {count !== undefined && <span className="mono muted ml-1.5 text-[10px]">{count}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
