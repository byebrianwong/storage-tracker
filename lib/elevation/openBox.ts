import type { LaidOutContainer } from './layout'

/**
 * Geometry for a container that has been opened.
 *
 * The elevation is pure output of the data (section 6), and that holds for the
 * open state too: this function decides where the lid, the interior and the
 * item chips go, and ElevationCanvas just draws what it is told. The motion
 * itself is CSS, driven by the `order` field on each chip.
 *
 * Everything is in the same user units as layoutElevation, so the numbers below
 * are relative to a default row that is BASE_ROW_H (150) tall.
 */

/** The band at the top of the box that lifts away as the lid. */
export const LID_H = 26
/** Inset from the box edges to the interior cavity. */
export const WALL = 7
/** Room kept at the bottom of an open box for its label. */
export const LABEL_BAND = 24
export const CHIP_H = 26
export const CHIP_GAP = 6
/** Narrowest a chip may be before the grid drops to fewer columns. */
export const CHIP_MIN_W = 92
/** Never show more than this many chips, however big the box is. */
export const MAX_CHIPS = 8
/**
 * Average glyph advance as a fraction of font size, used to decide where a
 * chip label has to be cut. Chip labels are drawn at CHIP_FONT user units.
 */
export const CHIP_FONT = 10
const ADVANCE = 0.58
/** Horizontal padding inside a chip. */
export const CHIP_PAD = 7
/** The item icon at the left of each chip, and the space after it. */
export const CHIP_ICON = 12
export const CHIP_ICON_GAP = 4

export type OpenChip = {
  id: string
  /** The item name, cut to what the chip can hold. */
  label: string
  /** Blank for a placeholder chip drawn while the real items are loading. */
  pending: boolean
  /** Reveal order, 0 upwards. Drives the CSS animation delay. */
  order: number
  x: number
  y: number
  w: number
  h: number
}

export type OpenBoxLayout = {
  /** The lid band. It rotates and lifts about its own top edge. */
  lid: { x: number; y: number; w: number; h: number }
  /**
   * The whole inside of the box, drawn dark so that the lid moving away reads
   * as a cavity rather than as a band sliding off a flat rectangle. It reaches
   * up under the lid, which is the part the eye checks.
   */
  cavity: { x: number; y: number; w: number; h: number }
  /** Where the chips go: the cavity, less the lid band and the label band. */
  interior: { x: number; y: number; w: number; h: number }
  chips: OpenChip[]
  /**
   * The "+N more" chip, in the slot after the last real one. Null when
   * everything fits. The count is never silently wrong.
   */
  overflowChip: OpenChip | null
  /** Items the box had no room to show. 0 when everything is on screen. */
  overflow: number
  /** Baseline for the label, which moves out of the way of the chips. */
  labelY: number
  cols: number
  rows: number
}

/** Cut a label to the number of glyphs a chip of this width can hold. */
export function fitLabel(label: string, width: number): string {
  const room = Math.floor((width - CHIP_PAD * 2) / (CHIP_FONT * ADVANCE))
  if (room <= 1) return ''
  if (label.length <= room) return label
  return `${label.slice(0, Math.max(1, room - 1)).trimEnd()}…`
}

type OpenItem = { id: string; name: string }

/**
 * Lay out the inside of one open container.
 *
 * `items` may be shorter than the container's own item count while the real
 * names are still loading; pass `pending` and the chips are drawn blank.
 */
export function layoutOpenBox(
  box: Pick<LaidOutContainer, 'x' | 'y' | 'w' | 'h'>,
  items: OpenItem[],
  pending = false,
): OpenBoxLayout {
  const lidH = Math.min(LID_H, box.h / 3)
  const lid = { x: box.x, y: box.y, w: box.w, h: lidH }

  const inset = Math.min(WALL, box.w / 4, box.h / 4)
  const cavity = {
    x: box.x + inset,
    y: box.y + inset,
    w: Math.max(0, box.w - inset * 2),
    h: Math.max(0, box.h - inset * 2),
  }

  const interior = {
    x: box.x + WALL,
    y: box.y + lidH,
    w: Math.max(0, box.w - WALL * 2),
    h: Math.max(0, box.h - lidH - LABEL_BAND - WALL),
  }
  const labelY = box.y + box.h - 8

  // A box too small to hold a single chip still opens, it just shows nothing
  // inside. Better than drawing chips that overlap their own walls.
  if (interior.w < CHIP_MIN_W / 2 || interior.h < CHIP_H) {
    return {
      lid, cavity, interior, chips: [], overflowChip: null,
      overflow: items.length, labelY, cols: 0, rows: 0,
    }
  }

  const cols = Math.max(1, Math.floor((interior.w + CHIP_GAP) / (CHIP_MIN_W + CHIP_GAP)))
  const rows = Math.max(1, Math.floor((interior.h + CHIP_GAP) / (CHIP_H + CHIP_GAP)))
  const capacity = Math.min(cols * rows, MAX_CHIPS)

  // When there is more than fits, the last slot goes to the "+N" chip.
  const shown = items.length > capacity ? capacity - 1 : items.length
  const overflow = items.length - shown

  const chipW = (interior.w - CHIP_GAP * (cols - 1)) / cols

  /** Where the nth chip sits: reading order, left to right then down. */
  const slot = (i: number) => ({
    x: interior.x + (i % cols) * (chipW + CHIP_GAP),
    y: interior.y + Math.floor(i / cols) * (CHIP_H + CHIP_GAP),
    w: chipW,
    h: CHIP_H,
  })

  const chips = items.slice(0, shown).map((item, i) => ({
    id: item.id,
    // The icon takes the left of the chip, so the name gets what is left.
    label: pending ? '' : fitLabel(item.name, chipW - CHIP_ICON - CHIP_ICON_GAP),
    pending,
    order: i,
    ...slot(i),
  }))

  const overflowChip: OpenChip | null = overflow > 0
    ? { id: 'overflow', label: `+${overflow}`, pending: false, order: shown, ...slot(shown) }
    : null

  return { lid, cavity, interior, chips, overflowChip, overflow, labelY, cols, rows }
}

/**
 * Placeholder items for a box whose contents have not arrived yet. The box can
 * open the moment it is tapped rather than waiting on the network, and the
 * chips fill in underneath.
 */
export function pendingItems(count: number): OpenItem[] {
  return Array.from({ length: Math.max(0, Math.min(count, MAX_CHIPS)) }, (_, i) => ({
    id: `pending-${i}`,
    name: '',
  }))
}
