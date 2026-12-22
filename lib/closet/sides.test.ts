import { describe, expect, it } from 'vitest'
import type { ZoneWithLayout } from '@/lib/types'
import {
  CLOSET_TEMPLATES, CLOSET_TEMPLATE_IDS, IMPLICIT_SIDE_ID, evenSpans, fitsOnShelf, freeRuns, nextLabel, orderedSides, placeOnShelf, plannedContainers, shelfDisplayName, sideOfContainer, sideView, wallSlots, moveTargetsOf,
} from './sides'

const container = (id: string, start: number, span: number, label = id) => ({
  id, shelf_id: 's', label, kind: 'bin' as const, col_start: start, col_span: span,
  color_tag: null, notes: null, capacity_hint: null, sort_order: 0, item_count: 0,
})

const zone = (over: Partial<ZoneWithLayout> = {}): ZoneWithLayout => ({
  id: 'z', floor_id: 'f', name: 'Walk-in', code: 'B1', room_label: null,
  polygon: [[0, 0], [1, 0], [1, 1]], label_anchor: null, grid_cols: 12, notes: null, sort_order: 0,
  sides: [
    { id: 'back', zone_id: 'z', name: 'Back', position: 0, grid_cols: 16 },
    { id: 'left', zone_id: 'z', name: 'Left', position: -1, grid_cols: 8 },
    { id: 'right', zone_id: 'z', name: 'Right', position: 1, grid_cols: 8 },
  ],
  shelves: [
    { id: 's1', zone_id: 'z', side_id: 'left', name: 'Top shelf', row_index: 0, height_units: 1,
      containers: [container('c1', 0, 4, 'B1-1')] },
    { id: 's2', zone_id: 'z', side_id: 'back', name: 'Top shelf', row_index: 1, height_units: 1,
      containers: [container('c2', 0, 4, 'B1-2')] },
    { id: 's3', zone_id: 'z', side_id: 'back', name: 'Floor', row_index: 2, height_units: 1,
      containers: [] },
  ],
  ...over,
})

describe('sides', () => {
  it('orders sides left to right by position', () => {
    expect(orderedSides(zone()).map((s) => s.id)).toEqual(['left', 'back', 'right'])
  })

  it('gives a zone with no side rows one stand-in side holding every shelf', () => {
    const z = zone({ sides: [] })
    expect(orderedSides(z)).toEqual([expect.objectContaining({ id: IMPLICIT_SIDE_ID, grid_cols: 12 })])
    expect(sideView(z, null).shelves).toHaveLength(3)
  })

  it('narrows a zone to one side and uses that side column count', () => {
    const view = sideView(zone(), 'back')
    expect(view.shelves.map((s) => s.id)).toEqual(['s2', 's3'])
    expect(view.grid_cols).toBe(16)
  })

  it('falls back to the first side for an unknown id', () => {
    expect(sideView(zone(), 'nope').shelves.map((s) => s.id)).toEqual(['s1'])
  })

  it('finds the side a container is on', () => {
    expect(sideOfContainer(zone(), 'c2')).toBe('back')
    expect(sideOfContainer(zone(), 'missing')).toBeNull()
  })

  it('names the side in front of the shelf only when there is more than one side', () => {
    const z = zone()
    expect(shelfDisplayName(z, z.shelves[0])).toBe('Left / Top shelf')
    const single = zone({ sides: [z.sides[0]] })
    expect(shelfDisplayName(single, z.shelves[1])).toBe('Top shelf')
  })
})

describe('wallSlots', () => {
  it('puts named walls where their names say', () => {
    expect(wallSlots(zone().sides)).toEqual({ back: 'back', left: 'left', right: 'right' })
  })

  it('puts a single oddly named side on the back wall', () => {
    expect(wallSlots([{ id: 'a', name: 'Shoe wall' }])).toEqual({ a: 'back' })
  })

  it('fills the free slots with the rest', () => {
    expect(wallSlots([
      { id: 'r', name: 'Right' }, { id: 'x', name: 'Hooks' }, { id: 'y', name: 'Rack' },
    ])).toEqual({ r: 'right', x: 'back', y: 'left' })
  })
})

describe('column arithmetic', () => {
  it('splits a shelf evenly, wider pieces first', () => {
    expect(evenSpans(12, 5).map((s) => s.span)).toEqual([3, 3, 2, 2, 2])
    expect(evenSpans(12, 3)).toEqual([{ start: 0, span: 4 }, { start: 4, span: 4 }, { start: 8, span: 4 }])
    expect(evenSpans(4, 10)).toHaveLength(4)
  })

  it('lists empty runs', () => {
    expect(freeRuns([container('a', 2, 3), container('b', 8, 2)], 12)).toEqual([
      { start: 0, span: 2 }, { start: 5, span: 3 }, { start: 10, span: 2 },
    ])
  })

  it('places a new container in the first run wide enough, else shrinks it', () => {
    const shelf = [container('a', 2, 3), container('b', 8, 2)]
    expect(placeOnShelf(shelf, 12, 3)).toEqual({ start: 5, span: 3 })
    expect(placeOnShelf(shelf, 12, 6)).toEqual({ start: 5, span: 3 })
    expect(placeOnShelf([container('full', 0, 12)], 12, 1)).toBeNull()
  })

  it('checks a move against everything but the container being moved', () => {
    const shelf = [container('a', 0, 4), container('b', 4, 4)]
    expect(fitsOnShelf(shelf, 12, 2, 4, 'a')).toBe(false)
    expect(fitsOnShelf(shelf, 12, 8, 4, 'a')).toBe(true)
    expect(fitsOnShelf(shelf, 12, 0, 4, 'a')).toBe(true)
    expect(fitsOnShelf(shelf, 12, 10, 4)).toBe(false)
  })

  it('picks the smallest free label number', () => {
    expect(nextLabel(zone())).toBe('B1-3')
    expect(nextLabel(zone({ code: null }))).toBe('Bin 1')
    expect(nextLabel(zone(), ['B1-3'])).toBe('B1-4')
  })
})

describe('templates', () => {
  it('gives a walk-in three sides', () => {
    expect(CLOSET_TEMPLATES.walk_in.sides.map((s) => s.name)).toEqual(['Left', 'Back', 'Right'])
  })

  it('keeps every template within the limits the database enforces', () => {
    for (const id of CLOSET_TEMPLATE_IDS) {
      const t = CLOSET_TEMPLATES[id]
      expect(t.sides.length).toBeGreaterThanOrEqual(1)
      expect(t.sides.length).toBeLessThanOrEqual(4)
      for (const side of t.sides) {
        expect(side.cols).toBeGreaterThanOrEqual(1)
        expect(side.cols).toBeLessThanOrEqual(48)
        for (const shelf of side.shelves) {
          expect(shelf.height).toBeGreaterThanOrEqual(1)
          expect(shelf.height).toBeLessThanOrEqual(4)
          const planned = plannedContainers(shelf, side, t.sides.length)
          expect(planned.reduce((n, c) => n + c.span, 0)).toBeLessThanOrEqual(side.cols)
        }
      }
    }
  })

  it('names template containers by side on a closet with several sides', () => {
    const t = CLOSET_TEMPLATES.walk_in
    const left = t.sides[0]
    expect(plannedContainers(left.shelves[1], left, 3)).toEqual([
      { label: 'Left rod', kind: 'rod', start: 0, span: 12 },
    ])
    const cab = CLOSET_TEMPLATES.cabinet.sides[0]
    expect(plannedContainers(cab.shelves[0], cab, 1).map((c) => c.label)).toEqual(['Upper door 1', 'Upper door 2'])
  })
})

describe('moveTargetsOf', () => {
  const box = (id: string, col_start: number) => ({ id, label: `Box ${id}`, col_start })

  it('lists boxes wall by wall, top shelf first, left to right', () => {
    const targets = moveTargetsOf([{
      id: 'z1', name: 'Walk-in',
      sides: [{ id: 'right', name: 'Right', position: 1 }, { id: 'left', name: 'Left', position: 0 }],
      shelves: [
        { name: 'Top', side_id: 'right', row_index: 0, containers: [box('d', 0)] },
        { name: 'Floor', side_id: 'left', row_index: 3, containers: [box('c', 0)] },
        { name: 'Top', side_id: 'left', row_index: 2, containers: [box('b', 6), box('a', 0)] },
      ],
    }])
    expect(targets.map((t) => t.id)).toEqual(['a', 'b', 'c', 'd'])
    // More than one wall, so the wall is part of the shelf name.
    expect(targets.map((t) => t.shelfName)).toEqual(['Left / Top', 'Left / Top', 'Left / Floor', 'Right / Top'])
  })

  it('covers every zone, in the order given, and says which one', () => {
    const zone = (id: string, name: string) => ({
      id, name, sides: [], shelves: [{ name: 'Shelf', side_id: 'all', row_index: 0, containers: [box(`${id}-box`, 0)] }],
    })
    expect(moveTargetsOf([zone('pantry', 'Pantry'), zone('attic', 'Attic')])).toEqual([
      { id: 'pantry-box', label: 'Box pantry-box', shelfName: 'Shelf', zoneId: 'pantry', zoneName: 'Pantry' },
      { id: 'attic-box', label: 'Box attic-box', shelfName: 'Shelf', zoneId: 'attic', zoneName: 'Attic' },
    ])
  })

  it('skips zones with no boxes', () => {
    expect(moveTargetsOf([{ id: 'z', name: 'Empty', sides: [], shelves: [] }])).toEqual([])
  })
})
