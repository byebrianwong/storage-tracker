import { describe, it, expect } from 'vitest'
import {
  layoutOpenBox, fitLabel, pendingItems,
  LID_H, WALL, LABEL_BAND, CHIP_H, CHIP_GAP, CHIP_MIN_W, MAX_CHIPS,
} from './openBox'

/** A default shelf cell: BASE_ROW_H 150 minus the label strip and board gap. */
const cell = (over: Partial<{ x: number; y: number; w: number; h: number }> = {}) =>
  ({ x: 100, y: 60, w: 300, h: 120, ...over })

const items = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `i${i}`, name: `Item number ${i}` }))

describe('layoutOpenBox', () => {
  it('is deterministic: same input, identical output', () => {
    const box = cell()
    expect(layoutOpenBox(box, items(4))).toEqual(layoutOpenBox(box, items(4)))
  })

  it('puts the lid across the top of the box', () => {
    const l = layoutOpenBox(cell(), items(3))
    expect(l.lid).toEqual({ x: 100, y: 60, w: 300, h: LID_H })
  })

  it('shrinks the lid rather than overrunning a short box', () => {
    const l = layoutOpenBox(cell({ h: 48 }), [])
    expect(l.lid.h).toBe(16)
    expect(l.lid.h).toBeLessThan(LID_H)
  })

  it('opens a cavity inside the walls, under the lid, above the label', () => {
    const box = cell()
    const l = layoutOpenBox(box, items(3))
    expect(l.interior.x).toBe(box.x + WALL)
    expect(l.interior.y).toBe(box.y + LID_H)
    expect(l.interior.w).toBe(box.w - WALL * 2)
    expect(l.interior.h).toBe(box.h - LID_H - LABEL_BAND - WALL)
    // the label sits below the cavity, not over it
    expect(l.labelY).toBeGreaterThan(l.interior.y + l.interior.h)
  })

  it('reaches the cavity up under the lid, so the lid uncovers a hole', () => {
    const box = cell()
    const l = layoutOpenBox(box, items(3))
    expect(l.cavity.y).toBeLessThan(l.lid.y + l.lid.h)
    expect(l.cavity.x).toBeGreaterThanOrEqual(box.x)
    expect(l.cavity.x + l.cavity.w).toBeLessThanOrEqual(box.x + box.w)
    expect(l.cavity.y + l.cavity.h).toBeLessThanOrEqual(box.y + box.h)
  })

  it('never insets a sliver of a box past its own middle', () => {
    const l = layoutOpenBox({ x: 0, y: 0, w: 12, h: 12 }, [])
    expect(l.cavity.w).toBeGreaterThan(0)
    expect(l.cavity.h).toBeGreaterThan(0)
  })

  it('keeps every chip inside the cavity', () => {
    const l = layoutOpenBox(cell({ w: 420, h: 270 }), items(MAX_CHIPS))
    expect(l.chips.length).toBeGreaterThan(1)
    for (const chip of l.chips) {
      expect(chip.x).toBeGreaterThanOrEqual(l.interior.x)
      expect(chip.x + chip.w).toBeLessThanOrEqual(l.interior.x + l.interior.w + 0.001)
      expect(chip.y).toBeGreaterThanOrEqual(l.interior.y)
      expect(chip.y + chip.h).toBeLessThanOrEqual(l.interior.y + l.interior.h + 0.001)
    }
  })

  it('never overlaps two chips', () => {
    const l = layoutOpenBox(cell({ w: 420, h: 270 }), items(MAX_CHIPS))
    for (const a of l.chips) {
      for (const b of l.chips) {
        if (a === b) continue
        const apart = a.x + a.w <= b.x + 0.001 || b.x + b.w <= a.x + 0.001
          || a.y + a.h <= b.y + 0.001 || b.y + b.h <= a.y + 0.001
        expect(apart).toBe(true)
      }
    }
  })

  it('fills the cavity width exactly, gaps included', () => {
    const l = layoutOpenBox(cell({ w: 420 }), items(8))
    const row = l.chips.filter((c) => c.y === l.chips[0].y)
    const used = row.reduce((w, c) => w + c.w, 0) + CHIP_GAP * (row.length - 1)
    expect(used).toBeCloseTo(l.interior.w)
  })

  it('drops to one column when the box is narrow', () => {
    const l = layoutOpenBox(cell({ w: CHIP_MIN_W + WALL * 2 + 10 }), items(3))
    expect(l.cols).toBe(1)
    expect(l.chips.every((c) => c.x === l.interior.x)).toBe(true)
  })

  it('reveals chips in reading order, left to right then down', () => {
    const l = layoutOpenBox(cell({ w: 420, h: 270 }), items(6))
    const byOrder = [...l.chips].sort((a, b) => a.order - b.order)
    expect(byOrder.map((c) => c.order)).toEqual(l.chips.map((_, i) => i))
    for (let i = 1; i < byOrder.length; i++) {
      const prev = byOrder[i - 1]
      const next = byOrder[i]
      expect(next.y > prev.y || next.x > prev.x).toBe(true)
    }
  })

  it('counts the ones it cannot show instead of dropping them', () => {
    const many = 40
    const l = layoutOpenBox(cell(), items(many))
    expect(l.chips.length + l.overflow).toBe(many)
    expect(l.overflow).toBeGreaterThan(0)
    expect(l.overflowChip?.label).toBe(`+${l.overflow}`)
  })

  it('puts the overflow chip in the slot after the last real one', () => {
    const l = layoutOpenBox(cell(), items(40))
    const last = l.chips[l.chips.length - 1]
    const over = l.overflowChip
    if (!over) throw new Error('expected an overflow chip')
    expect(over.order).toBe(last.order + 1)
    expect(over.w).toBe(last.w)
    expect(over.x + over.w).toBeLessThanOrEqual(l.interior.x + l.interior.w + 0.001)
    expect(over.y + over.h).toBeLessThanOrEqual(l.interior.y + l.interior.h + 0.001)
    // the slot it takes is not one a real chip already holds
    expect(l.chips.some((c) => c.x === over.x && c.y === over.y)).toBe(false)
  })

  it('shows everything when everything fits, and then has no overflow chip', () => {
    const l = layoutOpenBox(cell({ w: 420, h: 270 }), items(3))
    expect(l.chips).toHaveLength(3)
    expect(l.overflow).toBe(0)
    expect(l.overflowChip).toBeNull()
  })

  it('still opens a box too small for a single chip, with nothing inside', () => {
    const l = layoutOpenBox({ x: 0, y: 0, w: 30, h: CHIP_H + LID_H }, items(2))
    expect(l.chips).toEqual([])
    expect(l.overflow).toBe(2)
    expect(l.lid.w).toBe(30)
  })

  it('marks placeholder chips pending and leaves them unlabelled', () => {
    const l = layoutOpenBox(cell(), pendingItems(3), true)
    expect(l.chips).toHaveLength(3)
    expect(l.chips.every((c) => c.pending && c.label === '')).toBe(true)
  })
})

describe('fitLabel', () => {
  it('leaves a label that fits alone', () => {
    expect(fitLabel('Wool hats', 200)).toBe('Wool hats')
  })

  it('cuts a long label and marks the cut', () => {
    const cut = fitLabel('Tax folders 2019 to 2024', 92)
    expect(cut.endsWith('…')).toBe(true)
    expect(cut.length).toBeLessThan('Tax folders 2019 to 2024'.length)
  })

  it('gives up rather than render one glyph and an ellipsis', () => {
    expect(fitLabel('Wool hats', 16)).toBe('')
  })
})

describe('pendingItems', () => {
  it('never asks for more placeholders than a box can draw', () => {
    expect(pendingItems(500)).toHaveLength(MAX_CHIPS)
  })

  it('handles an empty container', () => {
    expect(pendingItems(0)).toEqual([])
  })
})
