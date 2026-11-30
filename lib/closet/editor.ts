import { CELL_INSET, FRAME_PAD, LEFT_GUTTER, SHELF_LABEL_H, BOARD_GAP, type ElevationLayout } from '@/lib/elevation/layout'

/**
 * Pointer arithmetic for the closet editor: which shelf and column a point on
 * the elevation is over, and where a container at a given column range is
 * drawn. Pure, and in the elevation's own user units, so it is tested without
 * a DOM and always agrees with what layoutElevation draws.
 */

export type Cell = { shelfIndex: number; col: number }

/** The top and bottom of each shelf's row, in drawing order. */
export function rowBands(layout: ElevationLayout): { top: number; bottom: number }[] {
  // layoutElevation puts the label 13 units under the row's top and the board
  // BOARD_GAP above its bottom, so the row edges follow from those.
  return layout.shelves.map((s) => ({ top: s.labelY - 13, bottom: s.boardY + BOARD_GAP }))
}

/**
 * The shelf and column under a point, or null outside every shelf. Columns
 * are clamped to the grid, so a drag past either end of a shelf stays usable.
 */
export function cellAt(layout: ElevationLayout, cols: number, x: number, y: number): Cell | null {
  const bands = rowBands(layout)
  const shelfIndex = bands.findIndex((b) => y >= b.top && y < b.bottom)
  if (shelfIndex === -1) return null
  return { shelfIndex, col: columnAt(layout, cols, x) }
}

/** The column under an x position, clamped to 0..cols-1. */
export function columnAt(layout: ElevationLayout, cols: number, x: number): number {
  const left = LEFT_GUTTER + FRAME_PAD
  const raw = Math.floor(((x - left) / layout.contentW) * cols)
  return Math.min(cols - 1, Math.max(0, raw))
}

/** Where a container spanning [start, start + span) on a shelf is drawn. */
export function cellRect(layout: ElevationLayout, cols: number, shelfIndex: number, start: number, span: number) {
  const shelf = layout.shelves[shelfIndex]
  const top = shelf.labelY - 13
  const bottom = shelf.boardY + BOARD_GAP
  return {
    x: LEFT_GUTTER + FRAME_PAD + (start / cols) * layout.contentW + CELL_INSET,
    y: top + SHELF_LABEL_H,
    w: Math.max(8, (span / cols) * layout.contentW - CELL_INSET * 2),
    h: bottom - top - SHELF_LABEL_H - BOARD_GAP,
  }
}

/**
 * A move: the container keeps its width and its grab offset, so it does not
 * jump under the pointer, and it stays inside the grid.
 */
export function moveTo(hoverCol: number, grabOffset: number, span: number, cols: number): number {
  return Math.min(Math.max(0, hoverCol - grabOffset), Math.max(0, cols - span))
}

/** A resize from one edge, keeping the other edge where it is. */
export function resizeTo(
  edge: 'left' | 'right',
  hoverCol: number,
  start: number,
  span: number,
  cols: number,
): { start: number; span: number } {
  const end = start + span
  if (edge === 'left') {
    const next = Math.min(Math.max(0, hoverCol), end - 1)
    return { start: next, span: end - next }
  }
  const nextEnd = Math.max(Math.min(cols, hoverCol + 1), start + 1)
  return { start, span: nextEnd - start }
}

/** The columns between two cells of a drag on one shelf, either direction. */
export function spanBetween(a: number, b: number): { start: number; span: number } {
  return { start: Math.min(a, b), span: Math.abs(a - b) + 1 }
}
