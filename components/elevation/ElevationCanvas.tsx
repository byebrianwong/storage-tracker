'use client'

import type { CSSProperties } from 'react'
import { layoutElevation } from '@/lib/elevation/layout'
import {
  layoutOpenBox, pendingItems, CHIP_ICON, CHIP_ICON_GAP, CHIP_PAD,
} from '@/lib/elevation/openBox'
import { iconFor } from '@/lib/icons'
import { tagColor } from '@/lib/theme/tags'
import type { ItemDrag } from '@/components/items/useItemDrag'
import type { ZoneWithLayout } from '@/lib/types'

type Props = {
  zone: ZoneWithLayout
  selectedContainerId?: string | null
  /** Container ids matched by the current search, drawn with the hot outline. */
  highlightedIds?: ReadonlySet<string>
  /**
   * Contents of the selected container, drawn inside it as the lid comes off.
   * The list panel is the authoritative view; these are the same items, in the
   * place they actually live.
   */
  openItems?: { id: string; name: string; quantity?: number; category?: string | null; tags?: string[] | null }[]
  /** True while those contents are still loading, so the chips go in blank. */
  openPending?: boolean
  onSelect?: (containerId: string) => void
  /**
   * Turns every box into a place to drop an item, and lets the chips in the
   * open box be dragged out.
   */
  drag?: ItemDrag
}

/**
 * Section 6. A dumb mapping from layoutElevation() to SVG. All arithmetic lives
 * in the layout functions; all colour and all motion live in CSS custom
 * properties.
 *
 * The animation follows the same split. This file writes two numbers onto each
 * element — `--i`, the drawing order the layout assigned, and `--title-shift`,
 * how far a label must move to clear an open box — and globals.css decides what
 * those mean. Nothing here knows a duration.
 */
export function ElevationCanvas({
  zone, selectedContainerId, highlightedIds, openItems, openPending, onSelect, drag,
}: Props) {
  const layout = layoutElevation(zone)
  const dragging = drag?.active ?? null

  return (
    <svg
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      className="elevation block h-auto w-full"
      data-open={Boolean(selectedContainerId)}
      data-dragging={Boolean(dragging)}
      role="img"
      aria-label={`Straight on view of ${zone.name}`}
    >
      <defs>
        {/* Direction A fills a full container with drafting hatch. */}
        <pattern id="hatch" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill="var(--case-fill)" />
          <line x1="0" y1="0" x2="0" y2="6" stroke="var(--hair)" strokeWidth="1" />
        </pattern>
      </defs>

      <rect
        className="frame"
        x={layout.frame.x} y={layout.frame.y}
        width={layout.frame.w} height={layout.frame.h}
      />

      {layout.shelves.map((shelf) => (
        <g key={shelf.id} style={{ '--i': shelf.order } as CSSProperties}>
          <text className="shelflabel" x={layout.frame.x + 8} y={shelf.labelY}>
            {shelf.name}
          </text>
          {/*
            pathLength normalizes the line to 1 unit whatever its real length,
            so one stroke-dashoffset keyframe draws a board of any width.
          */}
          <line
            className="board"
            pathLength={1}
            x1={layout.frame.x} y1={shelf.boardY}
            x2={layout.frame.x + layout.frame.w} y2={shelf.boardY}
          />

          {shelf.containers.map((c) => {
            const selected = c.id === selectedContainerId
            const hit = highlightedIds?.has(c.id) ?? false
            // Placeholders until the real names land, so the box can open on
            // the tap rather than after the round trip.
            const contents = selected
              ? (openPending ? pendingItems(c.itemCount) : openItems ?? [])
              : []
            const open = layoutOpenBox(c, contents, Boolean(openPending))
            const titleY = c.y + c.h / 2 - 3

            return (
              <g
                key={c.id}
                className="box"
                data-selected={selected}
                data-hit={hit}
                data-open={selected}
                data-drop-id={drag ? c.id : undefined}
                data-drop-label={drag ? c.label : undefined}
                data-drag-source={dragging?.payload.from === c.id}
                style={{
                  '--tag-color': tagColor(c.colorTag),
                  '--i': c.order,
                  // How far the label travels to get out of the chips' way.
                  '--title-shift': `${open.labelY - titleY}px`,
                } as CSSProperties}
                tabIndex={0}
                role="button"
                aria-label={`${c.label}, ${c.itemCount} ${c.itemCount === 1 ? 'item' : 'items'}, on ${shelf.name}`}
                aria-pressed={selected}
                aria-expanded={selected}
                onClick={() => onSelect?.(c.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelect?.(c.id)
                  }
                }}
              >
                {/*
                  The entrance animation owns the transform on .box, so the
                  hover and open lift goes on this inner group instead. Two
                  elements, two transforms, neither overwrites the other.
                */}
                <g className="shift">
                  <rect className="body" x={c.x} y={c.y} width={c.w} height={c.h} />

                  {/* The dark inside, uncovered by the lid moving away. */}
                  <rect
                    className="interior"
                    x={open.cavity.x} y={open.cavity.y}
                    width={open.cavity.w} height={open.cavity.h}
                  />

                  {selected && open.chips.map((chip) => {
                    const item = chip.pending ? null : openItems?.find((i) => i.id === chip.id)
                    const draggable = Boolean(drag && item)
                    return (
                      <g
                        key={chip.id}
                        className="chip"
                        data-pending={chip.pending}
                        data-draggable={draggable}
                        data-dragging={dragging?.payload.id === chip.id}
                        style={{ '--i': chip.order } as CSSProperties}
                        {...(draggable && drag && item ? drag.bind({ ...item, from: c.id }) : {})}
                      >
                        <rect x={chip.x} y={chip.y} width={chip.w} height={chip.h} />
                        {item && (
                          <path
                            className="chip-icon"
                            d={iconFor(item).d}
                            transform={`translate(${chip.x + CHIP_PAD} ${chip.y + (chip.h - CHIP_ICON) / 2}) scale(${CHIP_ICON / 24})`}
                          />
                        )}
                        {chip.label && (
                          <text
                            x={chip.x + CHIP_PAD + CHIP_ICON + CHIP_ICON_GAP}
                            y={chip.y + chip.h / 2 + 3.5}
                          >
                            {chip.label}
                          </text>
                        )}
                      </g>
                    )
                  })}
                  {selected && open.overflowChip && (
                    <g
                      className="chip overflow"
                      style={{ '--i': open.overflowChip.order } as CSSProperties}
                    >
                      <rect
                        x={open.overflowChip.x} y={open.overflowChip.y}
                        width={open.overflowChip.w} height={open.overflowChip.h}
                      />
                      <text
                        x={open.overflowChip.x + open.overflowChip.w / 2}
                        y={open.overflowChip.y + open.overflowChip.h / 2 + 3.5}
                        textAnchor="middle"
                      >
                        {open.overflowChip.label}
                      </text>
                    </g>
                  )}

                  {/* Drawn after the contents: the lid is in front of them. */}
                  <rect
                    className="lid"
                    x={open.lid.x} y={open.lid.y}
                    width={open.lid.w} height={open.lid.h}
                  />

                  <rect
                    className="plate"
                    x={c.x + c.w / 2 - 52} y={c.y + c.h / 2 - 26}
                    width={104} height={34} rx={2}
                  />
                  <text
                    className="boxtitle"
                    x={c.x + c.w / 2} y={titleY}
                    textAnchor="middle"
                  >
                    {c.label}
                  </text>
                  <text
                    className="boxmeta"
                    x={c.x + c.w / 2} y={c.y + c.h / 2 + 14}
                    textAnchor="middle"
                  >
                    {c.itemCount} {c.itemCount === 1 ? 'item' : 'items'}
                  </text>
                  <circle className="knob" cx={c.x + c.w / 2} cy={c.y + c.h - 18} r={5} />
                </g>
              </g>
            )
          })}
        </g>
      ))}

      {/* Height dimension, direction A only, hidden by --dim-display elsewhere. */}
      {layout.shelves.length > 0 && (
        <g>
          <line className="dim" x1={layout.dimension.x} y1={layout.dimension.y1}
                x2={layout.dimension.x} y2={layout.dimension.y2} />
          <line className="dim" x1={layout.dimension.x - 5} y1={layout.dimension.y1}
                x2={layout.dimension.x + 5} y2={layout.dimension.y1} />
          <line className="dim" x1={layout.dimension.x - 5} y1={layout.dimension.y2}
                x2={layout.dimension.x + 5} y2={layout.dimension.y2} />
          <text className="dimtext" x={layout.dimension.x} y={layout.dimension.y1 - 10}
                textAnchor="middle">
            {layout.dimension.label}
          </text>
        </g>
      )}
    </svg>
  )
}
