import { z } from 'zod'
import { WallSchema, PlanLabelSchema, type PlanDrawing, type PlanLabel, type Point, type Wall } from '@/lib/types'

/**
 * Drawn floor plans: walls, doors, windows and room labels.
 *
 * Every point is normalized to 0..1, like zone polygons, so the plan has one
 * coordinate system whether or not it has an image. Feet only exist here, for
 * snapping, measuring and the grid, and are worked out from the floor's size.
 *
 * Everything in this file is pure.
 */

/** Size used for a drawn plan that has never been given one. */
export const DEFAULT_SIZE_FT = { width: 40, depth: 30 }

/** Grid snap step. Half a foot is fine enough for closet depths. */
export const SNAP_FT = 0.5

/** A wall shorter than this is a slip of the mouse, not a wall. */
export const MIN_WALL_FT = 0.25

/** Limits on what one floor may store, enforced again by the server action. */
export const MAX_WALLS = 2000
export const MAX_LABELS = 200

export type PlanFrame = {
  /** Width over depth, the shape of the plan on screen. */
  ratio: number
  widthFt: number
  depthFt: number
  hasImage: boolean
}

/**
 * The plan's shape and real size.
 *
 * With an image, the image's pixel size sets the shape and `widthFt` only
 * sets the scale (the depth follows from the shape). Without one, the stored
 * width and depth set both.
 */
export function planFrame(floor: {
  hasImage: boolean
  planWidth: number | null
  planHeight: number | null
  widthFt: number | null
  depthFt: number | null
}): PlanFrame {
  const widthFt = positive(floor.widthFt) ?? DEFAULT_SIZE_FT.width
  if (floor.hasImage && positive(floor.planWidth) && positive(floor.planHeight)) {
    const ratio = floor.planWidth! / floor.planHeight!
    return { ratio, widthFt, depthFt: widthFt / ratio, hasImage: true }
  }
  const depthFt = positive(floor.depthFt) ?? DEFAULT_SIZE_FT.depth
  return { ratio: widthFt / depthFt, widthFt, depthFt, hasImage: floor.hasImage }
}

function positive(v: number | null | undefined): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null
}

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0)

/** Normalized point to feet from the top left corner. */
export function toFeet(p: Point, frame: PlanFrame): Point {
  return [p[0] * frame.widthFt, p[1] * frame.depthFt]
}

/** Feet from the top left corner to a normalized point, clamped onto the plan. */
export function fromFeet(p: Point, frame: PlanFrame): Point {
  return [clamp01(p[0] / frame.widthFt), clamp01(p[1] / frame.depthFt)]
}

/** Snap a normalized point to the nearest grid intersection. */
export function snapPoint(p: Point, frame: PlanFrame, stepFt: number = SNAP_FT): Point {
  const [x, y] = toFeet(p, frame)
  return fromFeet([Math.round(x / stepFt) * stepFt, Math.round(y / stepFt) * stepFt], frame)
}

/**
 * Keep a line from `from` to `p` horizontal or vertical, whichever is closer.
 * Compared in feet, because on a wide plan a normalized unit across is longer
 * than a normalized unit down.
 */
export function straighten(from: Point, p: Point, frame: PlanFrame): Point {
  const [fx, fy] = toFeet(from, frame)
  const [px, py] = toFeet(p, frame)
  return Math.abs(px - fx) >= Math.abs(py - fy)
    ? fromFeet([px, fy], frame)
    : fromFeet([fx, py], frame)
}

export function distanceFt(a: Point, b: Point, frame: PlanFrame): number {
  const [ax, ay] = toFeet(a, frame)
  const [bx, by] = toFeet(b, frame)
  return Math.hypot(ax - bx, ay - by)
}

export function wallLengthFt(wall: Pick<Wall, 'a' | 'b'>, frame: PlanFrame): number {
  return distanceFt(wall.a, wall.b, frame)
}

/** Shortest distance in feet from a point to a wall segment. */
export function distanceToWallFt(p: Point, wall: Pick<Wall, 'a' | 'b'>, frame: PlanFrame): number {
  const [px, py] = toFeet(p, frame)
  const [ax, ay] = toFeet(wall.a, frame)
  const [bx, by] = toFeet(wall.b, frame)
  const dx = bx - ax
  const dy = by - ay
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / len2))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

/** Index of the wall nearest `p`, if it is within `maxFt`. Later walls win ties. */
export function nearestWall(p: Point, walls: Wall[], frame: PlanFrame, maxFt: number): number | null {
  let best: number | null = null
  let bestDistance = maxFt
  walls.forEach((wall, i) => {
    const d = distanceToWallFt(p, wall, frame)
    if (d <= bestDistance) {
      bestDistance = d
      best = i
    }
  })
  return best
}

/**
 * The wall end nearest `p` within `maxFt`, so a new wall can start exactly
 * where an old one stops. Corners that meet exactly draw cleanly; corners off
 * by an inch leave a notch.
 */
export function nearestEndpoint(p: Point, walls: Wall[], frame: PlanFrame, maxFt: number): Point | null {
  let best: Point | null = null
  let bestDistance = maxFt
  for (const wall of walls) {
    for (const end of [wall.a, wall.b]) {
      const d = distanceFt(p, end, frame)
      if (d <= bestDistance) {
        bestDistance = d
        best = end
      }
    }
  }
  return best
}

/** Four walls around the rectangle with corners `a` and `b`, or null if too small. */
export function roomWalls(a: Point, b: Point, frame: PlanFrame): Wall[] | null {
  const x0 = Math.min(a[0], b[0])
  const x1 = Math.max(a[0], b[0])
  const y0 = Math.min(a[1], b[1])
  const y1 = Math.max(a[1], b[1])
  if ((x1 - x0) * frame.widthFt < MIN_WALL_FT || (y1 - y0) * frame.depthFt < MIN_WALL_FT) return null
  const tl: Point = [x0, y0]
  const tr: Point = [x1, y0]
  const br: Point = [x1, y1]
  const bl: Point = [x0, y1]
  return [
    { a: tl, b: tr, kind: 'wall' },
    { a: tr, b: br, kind: 'wall' },
    { a: br, b: bl, kind: 'wall' },
    { a: bl, b: tl, kind: 'wall' },
  ]
}

/** "12′ 6″", rounded to the nearest inch. */
export function formatFeet(ft: number): string {
  const totalInches = Math.round(ft * 12)
  const feet = Math.floor(totalInches / 12)
  const inches = totalInches % 12
  return inches === 0 ? `${feet}′` : `${feet}′ ${inches}″`
}

/**
 * Grid line positions, normalized, every `stepFt` feet. `major` marks every
 * fifth line, drawn darker so distances can be counted at a glance.
 */
export function gridLines(frame: PlanFrame, stepFt = 1): { x: { at: number; major: boolean }[]; y: { at: number; major: boolean }[] } {
  const along = (extentFt: number) => {
    const out: { at: number; major: boolean }[] = []
    // A huge plan at one foot would be thousands of lines; coarsen instead.
    let step = stepFt
    while (extentFt / step > 150) step *= 5
    for (let i = 1; i * step < extentFt; i++) {
      out.push({ at: (i * step) / extentFt, major: i % 5 === 0 })
    }
    return out
  }
  return { x: along(frame.widthFt), y: along(frame.depthFt) }
}

/** Move a wall rigidly by a normalized delta, stopping at the plan's edges. */
export function translateWall(wall: Wall, dx: number, dy: number): Wall {
  const minX = Math.min(wall.a[0], wall.b[0])
  const maxX = Math.max(wall.a[0], wall.b[0])
  const minY = Math.min(wall.a[1], wall.b[1])
  const maxY = Math.max(wall.a[1], wall.b[1])
  const ddx = Math.min(Math.max(dx, -minX), 1 - maxX)
  const ddy = Math.min(Math.max(dy, -minY), 1 - maxY)
  return { ...wall, a: [wall.a[0] + ddx, wall.a[1] + ddy], b: [wall.b[0] + ddx, wall.b[1] + ddy] }
}

/* -------------------------------------------------------------------------- */
/* Reading stored drawings                                                     */
/* -------------------------------------------------------------------------- */

/** A normalized point, strictly. The server action stores nothing looser. */
export const NormalizedPointSchema = z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)])

export const StoredWallSchema = WallSchema.extend({ a: NormalizedPointSchema, b: NormalizedPointSchema })
export const StoredLabelSchema = PlanLabelSchema.extend({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  text: z.string().trim().min(1).max(40),
})

/**
 * Parse the jsonb columns into a drawing. An invalid entry is dropped, not
 * fatal: one bad wall must not blank the whole plan.
 */
export function parseDrawing(walls: unknown, labels: unknown): PlanDrawing {
  const list = (v: unknown) => (Array.isArray(v) ? v : [])
  return {
    walls: list(walls).flatMap((w) => {
      const r = WallSchema.safeParse(w)
      return r.success ? [r.data as Wall] : []
    }),
    labels: list(labels).flatMap((l) => {
      const r = PlanLabelSchema.safeParse(l)
      return r.success ? [r.data as PlanLabel] : []
    }),
  }
}

export const EMPTY_DRAWING: PlanDrawing = { walls: [], labels: [] }
