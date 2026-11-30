import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SIZE_FT, distanceToWallFt, formatFeet, gridLines, nearestEndpoint, nearestWall,
  parseDrawing, planFrame, roomWalls, snapPoint, straighten, translateWall,
} from './drawing'
import type { Wall } from '@/lib/types'

const frame = planFrame({ hasImage: false, planWidth: null, planHeight: null, widthFt: 40, depthFt: 20 })

describe('planFrame', () => {
  it('uses the stored size for a drawn plan', () => {
    expect(frame).toEqual({ ratio: 2, widthFt: 40, depthFt: 20, hasImage: false })
  })

  it('falls back to the default size', () => {
    const f = planFrame({ hasImage: false, planWidth: null, planHeight: null, widthFt: null, depthFt: null })
    expect([f.widthFt, f.depthFt]).toEqual([DEFAULT_SIZE_FT.width, DEFAULT_SIZE_FT.depth])
  })

  it('lets an image set the shape, and the width set the scale', () => {
    const f = planFrame({ hasImage: true, planWidth: 1200, planHeight: 600, widthFt: 50, depthFt: 99 })
    expect(f).toEqual({ ratio: 2, widthFt: 50, depthFt: 25, hasImage: true })
  })
})

describe('snapping', () => {
  it('snaps to half feet', () => {
    // 0.513 * 40 ft = 20.52 ft, snaps to 20.5 ft.
    expect(snapPoint([0.513, 0.26], frame)).toEqual([20.5 / 40, 5 / 20])
  })

  it('straightens a line in feet, not normalized units', () => {
    // 4 ft across, 3 ft down: horizontal wins.
    expect(straighten([0, 0], [0.1, 0.15], frame)).toEqual([0.1, 0])
    // 2 ft across, 3 ft down: vertical wins.
    expect(straighten([0, 0], [0.05, 0.15], frame)).toEqual([0, 0.15])
  })

  it('finds the nearest wall end within reach', () => {
    const walls: Wall[] = [{ a: [0.5, 0.5], b: [0.75, 0.5], kind: 'wall' }]
    expect(nearestEndpoint([0.51, 0.5], walls, frame, 1)).toEqual([0.5, 0.5])
    expect(nearestEndpoint([0.6, 0.5], walls, frame, 1)).toBeNull()
  })
})

describe('walls', () => {
  const wall: Wall = { a: [0, 0.5], b: [1, 0.5], kind: 'wall' }

  it('measures distance to a wall in feet', () => {
    expect(distanceToWallFt([0.5, 0.6], wall, frame)).toBeCloseTo(2)
  })

  it('picks the wall under the pointer', () => {
    expect(nearestWall([0.5, 0.52], [wall], frame, 1)).toBe(0)
    expect(nearestWall([0.5, 0.9], [wall], frame, 1)).toBeNull()
  })

  it('makes four walls for a room, whichever way it was dragged', () => {
    const walls = roomWalls([0.5, 0.5], [0.25, 0.25], frame)!
    expect(walls).toHaveLength(4)
    expect(walls[0]).toEqual({ a: [0.25, 0.25], b: [0.5, 0.25], kind: 'wall' })
    expect(roomWalls([0.5, 0.5], [0.501, 0.9], frame)).toBeNull()
  })

  it('moves a wall rigidly and stops at the edge', () => {
    const moved = translateWall({ a: [0.8, 0.1], b: [0.9, 0.1], kind: 'door' }, 0.5, 0)
    expect(moved.a[0]).toBeCloseTo(0.9)
    expect(moved.b[0]).toBeCloseTo(1)
    expect(moved.kind).toBe('door')
  })
})

describe('formatting and grid', () => {
  it('formats feet and inches', () => {
    expect(formatFeet(12)).toBe('12′')
    expect(formatFeet(12.5)).toBe('12′ 6″')
    expect(formatFeet(2.99)).toBe('3′')
  })

  it('draws a line every foot with every fifth one marked', () => {
    const g = gridLines(frame)
    expect(g.x).toHaveLength(39)
    expect(g.y).toHaveLength(19)
    expect(g.x[4]).toEqual({ at: 5 / 40, major: true })
  })

  it('coarsens the grid on a huge plan', () => {
    const big = planFrame({ hasImage: false, planWidth: null, planHeight: null, widthFt: 500, depthFt: 500 })
    expect(gridLines(big).x.length).toBeLessThanOrEqual(150)
  })
})

describe('parseDrawing', () => {
  it('keeps valid entries and drops broken ones', () => {
    const d = parseDrawing(
      [{ a: [0, 0], b: [1, 0] }, { a: [0], b: 'x' }],
      [{ x: 0.5, y: 0.5, text: 'Kitchen' }, { x: 1 }],
    )
    expect(d.walls).toEqual([{ a: [0, 0], b: [1, 0], kind: 'wall' }])
    expect(d.labels).toEqual([{ x: 0.5, y: 0.5, text: 'Kitchen' }])
  })

  it('treats a non-list as empty', () => {
    expect(parseDrawing(null, {})).toEqual({ walls: [], labels: [] })
  })
})
