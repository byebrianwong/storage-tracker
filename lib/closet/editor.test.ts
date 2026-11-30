import { describe, expect, it } from 'vitest'
import { layoutElevation } from '@/lib/elevation/layout'
import type { ZoneWithLayout } from '@/lib/types'
import { cellAt, cellRect, columnAt, moveTo, resizeTo, rowBands, spanBetween } from './editor'

const box = (id: string, start: number, span: number) => ({
  id, shelf_id: 's', label: id, kind: 'bin' as const, col_start: start, col_span: span,
  color_tag: null, notes: null, capacity_hint: null, sort_order: 0, item_count: 0,
})

const zone: ZoneWithLayout = {
  id: 'z', floor_id: 'f', name: 'Z', code: null, room_label: null, polygon: [[0, 0], [1, 0], [1, 1]],
  label_anchor: null, grid_cols: 12, notes: null, sort_order: 0, sides: [],
  shelves: [
    { id: 'top', zone_id: 'z', side_id: 'x', name: 'Top', row_index: 0, height_units: 1, containers: [box('a', 0, 4)] },
    { id: 'rod', zone_id: 'z', side_id: 'x', name: 'Rod', row_index: 1, height_units: 2, containers: [] },
  ],
}
const layout = layoutElevation(zone)

describe('closet editor pointer arithmetic', () => {
  it('stacks row bands without gaps', () => {
    const [a, b] = rowBands(layout)
    expect(a.bottom).toBe(b.top)
    expect(b.bottom - b.top).toBe(2 * (a.bottom - a.top))
  })

  it('agrees with where layoutElevation draws a container', () => {
    const drawn = layout.shelves[0].containers[0]
    expect(cellRect(layout, 12, 0, 0, 4)).toEqual({ x: drawn.x, y: drawn.y, w: drawn.w, h: drawn.h })
  })

  it('finds the shelf and column under a point', () => {
    const r = cellRect(layout, 12, 1, 7, 1)
    expect(cellAt(layout, 12, r.x + r.w / 2, r.y + r.h / 2)).toEqual({ shelfIndex: 1, col: 7 })
    expect(cellAt(layout, 12, 500, 1)).toBeNull()
  })

  it('clamps columns to the grid', () => {
    expect(columnAt(layout, 12, -100)).toBe(0)
    expect(columnAt(layout, 12, 5000)).toBe(11)
  })

  it('moves with the grab offset and stays on the grid', () => {
    expect(moveTo(6, 1, 4, 12)).toBe(5)
    expect(moveTo(11, 0, 4, 12)).toBe(8)
    expect(moveTo(0, 3, 4, 12)).toBe(0)
  })

  it('resizes from either edge and never below one column', () => {
    expect(resizeTo('right', 7, 2, 3, 12)).toEqual({ start: 2, span: 6 })
    expect(resizeTo('right', 0, 2, 3, 12)).toEqual({ start: 2, span: 1 })
    expect(resizeTo('left', 0, 2, 3, 12)).toEqual({ start: 0, span: 5 })
    expect(resizeTo('left', 9, 2, 3, 12)).toEqual({ start: 4, span: 1 })
  })

  it('spans a drag in either direction', () => {
    expect(spanBetween(5, 2)).toEqual({ start: 2, span: 4 })
    expect(spanBetween(3, 3)).toEqual({ start: 3, span: 1 })
  })
})
