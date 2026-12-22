'use client'

import { useCallback, useEffect, useEffectEvent, useId, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import {
  boundingBox,
  centroid,
  clampPoint,
  expandForTouch,
  polygonArea,
  rectPolygon,
  toNormalized,
  toPixels,
} from '@/lib/geometry'
import type { PlanDrawing, PlanLabel, Point, Polygon, Wall, WallKind } from '@/lib/types'
import { createZone, deleteZone, updateZoneMeta, updateZonePolygon } from '@/app/actions/zones'
import { saveFloorDrawing } from '@/app/actions/floors'
import {
  MIN_WALL_FT, SNAP_FT, distanceFt, formatFeet, gridLines, nearestEndpoint, roomWalls, snapPoint,
  straighten, translateWall, wallLengthFt, type PlanFrame,
} from '@/lib/plan/drawing'
import { CLOSET_TEMPLATES, CLOSET_TEMPLATE_IDS, type ClosetTemplateId } from '@/lib/closet/sides'
import { PlanWalls } from './PlanDrawingLayer'

/* -------------------------------------------------------------------------- */
/* Pure editor math. Exported so lib/geometry/planEditor.test.ts can cover it   */
/* without a DOM. Nothing below this block reimplements lib/geometry.           */
/* -------------------------------------------------------------------------- */

/** Section 9.4's minimum touch target, and so the vertex grab radius. */
export const TOUCH_MIN_PX = 44

/** How near the pointer has to be to a corner to grab it instead of the body. */
export const VERTEX_GRAB_PX = TOUCH_MIN_PX / 2

/** Arrow key step, and the shifted step, in normalized units. */
export const NUDGE = 0.004
export const NUDGE_COARSE = 0.02

/**
 * Below this the drag was a click, not a rectangle. In normalized units, so on
 * a 1200 px wide plan it is a 6 px flick.
 */
export const MIN_RECT_SIDE = 0.005

/** A closed polygon flatter than this is a crease, not a storage area. */
const MIN_AREA = 1e-6

/**
 * Index of the corner nearest `p`, or null if the nearest one is further than
 * `maxPx` away on screen.
 *
 * The comparison happens in pixels, not normalized units, because the plan is
 * drawn with a non-uniform viewBox: 0.01 along x and 0.01 along y are different
 * distances under the user's finger, and a normalized radius would make corners
 * on a wide plan much easier to grab than tall ones.
 */
export function nearestVertex(
  poly: Polygon,
  p: Point,
  maxPx: number,
  width: number,
  height: number,
): number | null {
  const target = toPixels(p, width, height)
  let best: number | null = null
  let bestDistance = maxPx
  for (let i = 0; i < poly.length; i++) {
    const v = toPixels(poly[i], width, height)
    const distance = Math.hypot(v[0] - target[0], v[1] - target[1])
    if (distance <= bestDistance) {
      bestDistance = distance
      best = i
    }
  }
  return best
}

/**
 * A rectangle from a press and a release, or null when the gesture was too
 * small to have been meant as one.
 *
 * `rectPolygon` already clamps and sorts the corners, so every drag direction
 * lands on the same four points; all this adds is the "that was a click"
 * threshold, which is what stops a stray tap from creating a zero size zone.
 */
export function rectFromDrag(a: Point, b: Point, minSide: number = MIN_RECT_SIDE): Polygon | null {
  const poly = rectPolygon(a, b)
  const bb = boundingBox(poly)
  if (bb.w < minSide || bb.h < minSide) return null
  return poly
}

/**
 * Translate the whole polygon, clamped so its bounding box stays on the plan.
 *
 * Clamping each point on its own would deform the shape the moment one corner
 * reached an edge, which is exactly when a drag is hardest to control. The
 * delta is clamped instead, so the polygon slides until it touches and stops
 * rigid.
 */
export function translatePolygon(poly: Polygon, dx: number, dy: number): Polygon {
  if (poly.length === 0) return []
  const bb = boundingBox(poly)
  const clampDelta = (d: number, min: number, extent: number) => {
    const lo = -min
    const hi = 1 - min - extent
    // A polygon wider than the plan has no legal position; refuse to move it
    // rather than snapping it to an arbitrary edge.
    if (hi < lo) return 0
    if (!Number.isFinite(d)) return 0
    return Math.min(Math.max(d, lo), hi)
  }
  const ddx = clampDelta(dx, bb.x, bb.w)
  const ddy = clampDelta(dy, bb.y, bb.h)
  return poly.map((p): Point => [p[0] + ddx, p[1] + ddy])
}

/** One corner moved, clamped into 0..1. Out of range indexes are a no-op. */
export function replaceVertex(poly: Polygon, index: number, p: Point): Polygon {
  if (index < 0 || index >= poly.length) return poly
  const moved = clampPoint(p)
  return poly.map((v, i): Point => (i === index ? moved : v))
}

/**
 * A click-by-click draft turned into a storable polygon, or null if it is not
 * one yet.
 *
 * Consecutive duplicates are dropped because closing on a double click fires a
 * single click first, which has already placed a point exactly where the
 * closing one lands. The area check catches the other degenerate case: three
 * or more points that are all collinear.
 */
export function closeDraft(draft: Polygon): Polygon | null {
  const points: Polygon = []
  for (const p of draft) {
    const last = points[points.length - 1]
    if (last && last[0] === p[0] && last[1] === p[1]) continue
    points.push([p[0], p[1]])
  }
  // The first and last point meeting is the same duplicate, one lap around.
  const first = points[0]
  const last = points[points.length - 1]
  if (points.length > 3 && first && last && first[0] === last[0] && first[1] === last[1]) {
    points.pop()
  }
  if (points.length < 3) return null
  if (Math.abs(polygonArea(points)) < MIN_AREA) return null
  return points
}

/* -------------------------------------------------------------------------- */
/* Component                                                                    */
/* -------------------------------------------------------------------------- */

export type EditorZone = {
  id: string
  name: string
  code: string | null
  roomLabel: string | null
  polygon: Polygon
}

type Props = {
  floorId: string
  /** The uploaded image to trace over, if there is one. */
  planUrl: string | null
  frame: PlanFrame
  drawing: PlanDrawing
  zones: EditorZone[]
}

/**
 * What a press on the plan does.
 *
 * select   pick and move walls, room names and closets
 * wall     click corner to corner; each click ends one wall and starts the next
 * room     drag a rectangle, get four walls and a name
 * door     drag along a wall to cut a door into it
 * window   the same, for a window
 * label    click to write a room name
 * closet   drag a rectangle, get a closet set up from a template
 * shape    a closet of any shape, corner by corner
 */
export const TOOLS = ['select', 'wall', 'room', 'door', 'window', 'label', 'closet', 'shape'] as const
export type Tool = (typeof TOOLS)[number]

const TOOL_INFO: Record<Tool, { name: string; key: string; hint: string }> = {
  select: { name: 'Select', key: 'v', hint: 'Click a wall, name or closet to select it. Drag to move it, drag its ends or corners to reshape. Delete removes a wall or name.' },
  wall: { name: 'Wall', key: 'w', hint: 'Click where a wall starts, then click each corner. Double click, Enter or Escape stops. Walls stay straight; hold Shift for an angle.' },
  room: { name: 'Room', key: 'r', hint: 'Drag a rectangle to draw a room: four walls, then type its name.' },
  door: { name: 'Door', key: 'd', hint: 'Drag along a wall where the door goes.' },
  window: { name: 'Window', key: 'n', hint: 'Drag along a wall where the window goes.' },
  label: { name: 'Name', key: 't', hint: 'Click inside a room to write its name.' },
  closet: { name: 'Closet', key: 'c', hint: 'Drag a rectangle where the closet or storage is, then pick what kind it is.' },
  shape: { name: 'Odd shape', key: 'p', hint: 'Click each corner of an odd shaped storage area. Double click or Enter closes it.' },
}

type Selection =
  | { kind: 'wall'; index: number }
  | { kind: 'label'; index: number }
  | { kind: 'zone'; id: string }
  | null

/**
 * One gesture in progress. The surface holds the pointer capture for every
 * gesture, so moves and releases always reach its handlers, whichever element
 * the press started on.
 */
type Gesture =
  | { kind: 'zone'; zoneId: string; part: 'vertex' | 'body'; index: number; grab: Point; origin: Polygon }
  | { kind: 'wall-body'; index: number; grab: Point; origin: Wall; before: PlanDrawing }
  | { kind: 'wall-end'; ends: { index: number; end: 'a' | 'b' }[]; origin: Point; before: PlanDrawing }
  | { kind: 'label'; index: number; grab: Point; origin: PlanLabel; before: PlanDrawing; moved: boolean }
  | { kind: 'rect'; tool: 'room' | 'closet'; start: Point; current: Point }
  | { kind: 'line'; tool: 'door' | 'window'; start: Point; current: Point }
  | { kind: 'wall-press'; client: [number, number]; startedChain: boolean }

/** The inline form's subject: a shape with no row yet, or an existing zone. */
type Editing =
  | { kind: 'new'; polygon: Polygon; template: ClosetTemplateId }
  | { kind: 'existing'; zone: EditorZone }

/** A room name being typed, at a normalized point. index null means a new one. */
type LabelDraft = { index: number | null; x: number; y: number; text: string }

const points = (poly: Polygon) => poly.map(([x, y]) => `${x},${y}`).join(' ')
const samePoint = (a: Point, b: Point) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9

/** Zone id to the geometry the server last confirmed it holds. */
const acknowledged = (list: EditorZone[]) =>
  new Map(list.map((z): [string, Polygon] => [z.id, z.polygon]))

/** How long after the last change the drawing is saved. */
const SAVE_DELAY_MS = 600

/** How near, in screen pixels, a point must be to a wall end to join it. */
const MAGNET_PX = 12

/** A press that travels less than this is a click, not a drag. */
const CLICK_SLOP_PX = 6

/** Undo history length. */
const HISTORY = 100

const TEMPLATE_FOR_TOOL: Record<'closet' | 'shape', ClosetTemplateId> = { closet: 'reach_in', shape: 'blank' }

/**
 * The floor plan editor.
 *
 * A plan can be drawn from nothing: set its size, draw rooms and walls on a
 * one foot grid, cut doors and windows into them, name the rooms, then mark
 * where the storage is. An uploaded image is optional and, when there is one,
 * sits underneath as something to trace.
 *
 * Coordinates work exactly as in PlanCanvas: the SVG is `viewBox="0 0 1 1"`
 * with `preserveAspectRatio="none"`, so every point is stored and drawn in
 * normalized units. Feet appear only for snapping and measuring, and come
 * from the floor's size via lib/plan/drawing.
 *
 * Walls and room names are saved as one list on the floor, a moment after the
 * last change, and every change can be undone (Cmd or Ctrl Z). Closets are
 * rows of their own and save as they always did, one action per change;
 * undo does not reach them.
 *
 * Anything that has to look round or hold text (handles, names) is HTML
 * positioned in percentages, because the non-uniform viewBox would squash it.
 */
export function PlanEditor({ floorId, planUrl, frame, drawing: initialDrawing, zones }: Props) {
  // Pixel size the zone grab radius is measured against, from the real size.
  const px = { w: Math.round(frame.widthFt * 30), h: Math.round(frame.depthFt * 30) }

  // The drawing surface, held in state rather than a ref: every gesture
  // handler needs it, and state is safe to read wherever a handler is made.
  const [surface, setSurface] = useState<HTMLDivElement | null>(null)
  const hintId = useId()

  const [tool, setTool] = useState<Tool>('select')
  const [snap, setSnap] = useState(true)
  const [selection, setSelection] = useState<Selection>(null)
  const [gesture, setGesture] = useState<Gesture | null>(null)
  const [hover, setHover] = useState<Point | null>(null)
  const [chain, setChain] = useState<Point[]>([])
  const [draft, setDraft] = useState<Polygon>([])
  const [labelDraft, setLabelDraft] = useState<LabelDraft | null>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [saving, startSaving] = useTransition()

  /* ------------------------------ the drawing ------------------------------ */

  // Seeded once. The editor is the only writer of the drawing in this tab, so
  // a server copy arriving after a save is never newer than what is on screen.
  // The page remounts this component when the plan's size or image changes,
  // which is when the server's copy genuinely moves.
  const [drawing, setDrawing] = useState<PlanDrawing>(initialDrawing)
  const [past, setPast] = useState<PlanDrawing[]>([])
  const [future, setFuture] = useState<PlanDrawing[]>([])
  const [saveState, setSaveState] = useState<'saved' | 'waiting' | 'saving' | 'error'>('saved')

  const pendingSave = useRef<PlanDrawing | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const flushSave = useCallback(async () => {
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = null
    const next = pendingSave.current
    if (!next) return
    pendingSave.current = null
    setSaveState('saving')
    const result = await saveFloorDrawing({ floorId, walls: next.walls, labels: next.labels })
    // A newer change may have queued while this one was in flight.
    if (pendingSave.current) return
    if (result.ok) {
      setSaveState('saved')
    } else {
      setSaveState('error')
      setError(result.error)
    }
  }, [floorId])

  const queueSave = useCallback((next: PlanDrawing) => {
    pendingSave.current = next
    setSaveState('waiting')
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => { void flushSave() }, SAVE_DELAY_MS)
  }, [flushSave])

  // Leaving the page within the save delay must not lose the last change.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (pendingSave.current) e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      void flushSave()
    }
  }, [flushSave])

  /** A finished change: remembered for undo and saved. */
  const change = useCallback((next: PlanDrawing, before: PlanDrawing = drawing) => {
    setPast((p) => [...p.slice(-(HISTORY - 1)), before])
    setFuture([])
    setDrawing(next)
    queueSave(next)
  }, [drawing, queueSave])

  const undo = useCallback(() => {
    const previous = past[past.length - 1]
    if (!previous) return
    setPast((p) => p.slice(0, -1))
    setFuture((f) => [drawing, ...f])
    setDrawing(previous)
    setSelection(null)
    queueSave(previous)
  }, [past, drawing, queueSave])

  const redo = useCallback(() => {
    const next = future[0]
    if (!next) return
    setFuture((f) => f.slice(1))
    setPast((p) => [...p, drawing])
    setDrawing(next)
    setSelection(null)
    queueSave(next)
  }, [future, drawing, queueSave])

  /* -------------------------------- zones --------------------------------- */

  const [local, setLocal] = useState<EditorZone[]>(zones)
  const [acked, setAcked] = useState<ReadonlyMap<string, Polygon>>(() => acknowledged(zones))

  // The server list is the truth, but copying it in on every render would
  // clobber a drag in flight, so it is copied only when the server's own
  // geometry changed. Adjusted during render rather than in an effect: an
  // effect would paint the stale list first and then correct it.
  const signature = useMemo(() => JSON.stringify(zones), [zones])
  const [syncedTo, setSyncedTo] = useState(signature)
  if (signature !== syncedTo) {
    setSyncedTo(signature)
    setLocal(zones)
    setAcked(acknowledged(zones))
  }

  const decorated = useMemo(
    () => local.map((z) => ({
      ...z,
      label: centroid(z.polygon),
      hit: expandForTouch(z.polygon, TOUCH_MIN_PX, px.w, px.h),
    })),
    [local, px.w, px.h],
  )

  const selectedZone = selection?.kind === 'zone' ? local.find((z) => z.id === selection.id) ?? null : null
  const selectedWall = selection?.kind === 'wall' ? drawing.walls[selection.index] ?? null : null
  const selectedLabel = selection?.kind === 'label' ? drawing.labels[selection.index] ?? null : null

  const setPolygon = useCallback((zoneId: string, polygon: Polygon) => {
    setLocal((current) => current.map((z) => (z.id === zoneId ? { ...z, polygon } : z)))
  }, [])

  const commitZone = useCallback((zoneId: string, polygon: Polygon) => {
    const previous = acked.get(zoneId)
    startSaving(async () => {
      const result = await updateZonePolygon({ id: zoneId, polygon })
      if (result.ok) {
        setAcked((current) => new Map(current).set(zoneId, polygon))
        setError(null)
        return
      }
      setError(result.error)
      if (previous) setPolygon(zoneId, previous)
    })
  }, [acked, setPolygon])

  const nudgeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const commitZoneSoon = useCallback((zoneId: string, polygon: Polygon) => {
    if (nudgeTimer.current) clearTimeout(nudgeTimer.current)
    nudgeTimer.current = setTimeout(() => commitZone(zoneId, polygon), 500)
  }, [commitZone])
  useEffect(() => () => {
    if (nudgeTimer.current) clearTimeout(nudgeTimer.current)
  }, [])

  /* ------------------------------ coordinates ------------------------------ */

  /** Client pixels to normalized plan coordinates, clamped onto the plan. */
  const toNorm = useCallback((e: { clientX: number; clientY: number }): Point => {
    const box = surface?.getBoundingClientRect()
    if (!box) return [0, 0]
    return clampPoint(toNormalized([e.clientX - box.left, e.clientY - box.top], box.width, box.height))
  }, [surface])

  /** Feet per screen pixel right now, for turning pixel reach into feet. */
  const feetPerPx = () => {
    const width = surface?.getBoundingClientRect().width || 1
    return frame.widthFt / width
  }

  const snapIf = (p: Point): Point => (snap ? snapPoint(p, frame) : p)

  /**
   * Where a press lands once the drawing aids have had their say.
   *
   * A wall end within reach wins, so corners meet exactly. Otherwise the line
   * from `from` is kept straight (unless Shift is held) and the point goes to
   * the grid. Straightened again after snapping, because `from` may sit off
   * the grid on a traced plan.
   */
  function place(raw: Point, opts: { from?: Point | null; free?: boolean } = {}): Point {
    const magnet = nearestEndpoint(raw, drawing.walls, frame, MAGNET_PX * feetPerPx())
    if (magnet) return magnet
    const keepStraight = opts.from && !opts.free
    let p = keepStraight ? straighten(opts.from!, raw, frame) : raw
    p = snapIf(p)
    if (keepStraight) p = straighten(opts.from!, p, frame)
    return p
  }

  /* ---------------------------- tools and keys ---------------------------- */

  const endChain = useCallback(() => {
    setChain([])
    setHover(null)
  }, [])

  const cancelDrawing = useCallback(() => {
    setChain([])
    setDraft([])
    setHover(null)
    setGesture(null)
  }, [])

  const pickTool = useCallback((next: Tool) => {
    setTool(next)
    cancelDrawing()
    setLabelDraft(null)
    if (next !== 'select') setSelection(null)
  }, [cancelDrawing])

  const finishDraft = useCallback(() => {
    const polygon = closeDraft(draft)
    setDraft([])
    setHover(null)
    if (!polygon) {
      setError('That shape needs at least three corners')
      return
    }
    setError(null)
    setEditing({ kind: 'new', polygon, template: TEMPLATE_FOR_TOOL.shape })
  }, [draft])

  const deleteSelection = useCallback(() => {
    if (selection?.kind === 'wall') {
      change({ ...drawing, walls: drawing.walls.filter((_, i) => i !== selection.index) })
      setSelection(null)
    } else if (selection?.kind === 'label') {
      change({ ...drawing, labels: drawing.labels.filter((_, i) => i !== selection.index) })
      setSelection(null)
    }
  }, [selection, drawing, change])

  function nudgeSelection(dxFt: number, dyFt: number) {
    const dx = dxFt / frame.widthFt
    const dy = dyFt / frame.depthFt
    if (selection?.kind === 'wall' && selectedWall) {
      const walls = [...drawing.walls]
      walls[selection.index] = translateWall(selectedWall, dx, dy)
      change({ ...drawing, walls })
    } else if (selection?.kind === 'label' && selectedLabel) {
      const labels = [...drawing.labels]
      const [x, y] = clampPoint([selectedLabel.x + dx, selectedLabel.y + dy])
      labels[selection.index] = { ...selectedLabel, x, y }
      change({ ...drawing, labels })
    }
  }

  // An effect event, so the window listener below is attached once and still
  // sees the latest state, rather than being torn down on every render.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null
    const typing = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' ||
      target?.tagName === 'SELECT' || target?.isContentEditable
    if (typing) return

    const mod = e.metaKey || e.ctrlKey
    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      if (e.shiftKey) redo(); else undo()
      return
    }
    if (mod && e.key.toLowerCase() === 'y') {
      e.preventDefault()
      redo()
      return
    }
    if (mod || e.altKey) return

    if (e.key === 'Escape') {
      if (chain.length > 0 || draft.length > 0 || gesture) cancelDrawing()
      else if (labelDraft) setLabelDraft(null)
      else if (editing) setEditing(null)
      else if (selection) setSelection(null)
      else if (tool !== 'select') pickTool('select')
      return
    }
    if (e.key === 'Enter') {
      if (draft.length > 0) { e.preventDefault(); finishDraft() }
      else if (chain.length > 0) { e.preventDefault(); endChain() }
      return
    }
    if (e.key === 'Backspace' || e.key === 'Delete') {
      if (draft.length > 0) { e.preventDefault(); setDraft((d) => d.slice(0, -1)); return }
      if (selection?.kind === 'wall' || selection?.kind === 'label') { e.preventDefault(); deleteSelection() }
      return
    }
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    }
    if (arrows[e.key] && (selection?.kind === 'wall' || selection?.kind === 'label')) {
      e.preventDefault()
      const step = e.shiftKey ? 5 * SNAP_FT : SNAP_FT
      nudgeSelection(arrows[e.key][0] * step, arrows[e.key][1] * step)
      return
    }
    if (e.key.toLowerCase() === 'g') { setSnap((s) => !s); return }
    const picked = TOOLS.find((t) => TOOL_INFO[t].key === e.key.toLowerCase())
    if (picked) pickTool(picked)
  })

  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  /* ------------------------------ gestures -------------------------------- */

  const formOpen = editing !== null || labelDraft !== null

  function capture(e: React.PointerEvent) {
    surface?.setPointerCapture(e.pointerId)
  }

  function onSurfacePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (formOpen || e.button !== 0) return
    const p = toNorm(e)

    switch (tool) {
      case 'select':
        setSelection(null)
        return
      case 'wall': {
        e.preventDefault()
        capture(e)
        const startedChain = chain.length === 0
        if (startedChain) setChain([place(p)])
        setGesture({ kind: 'wall-press', client: [e.clientX, e.clientY], startedChain })
        return
      }
      case 'room':
      case 'closet': {
        e.preventDefault()
        capture(e)
        const start = place(p)
        setGesture({ kind: 'rect', tool, start, current: start })
        return
      }
      case 'door':
      case 'window': {
        e.preventDefault()
        capture(e)
        const start = place(p)
        setGesture({ kind: 'line', tool, start, current: start })
        return
      }
      case 'label': {
        e.preventDefault()
        const [x, y] = snapIf(p)
        setLabelDraft({ index: null, x, y, text: '' })
        return
      }
      case 'shape':
        // Placed on click, so a double click can close the shape.
        return
    }
  }

  function onSurfacePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const p = toNorm(e)
    const g = gesture

    if (!g) {
      if (tool === 'wall' && chain.length > 0) setHover(place(p, { from: chain[chain.length - 1], free: e.shiftKey }))
      else if (tool === 'shape' && draft.length > 0) setHover(snapIf(p))
      else if (tool !== 'select') setHover(place(p))
      return
    }

    switch (g.kind) {
      case 'wall-press':
        setHover(place(p, { from: chain[chain.length - 1], free: e.shiftKey }))
        return
      case 'rect':
        setGesture({ ...g, current: place(p) })
        return
      case 'line':
        setGesture({ ...g, current: place(p, { from: g.start, free: e.shiftKey }) })
        return
      case 'zone': {
        const dx = p[0] - g.grab[0]
        const dy = p[1] - g.grab[1]
        if (g.part === 'body') {
          // Snap the move so the first corner lands on the grid; the rest follow.
          const first = g.origin[0]
          const target = snapIf([first[0] + dx, first[1] + dy])
          setPolygon(g.zoneId, translatePolygon(g.origin, target[0] - first[0], target[1] - first[1]))
        } else {
          const from = g.origin[g.index]
          if (from) setPolygon(g.zoneId, replaceVertex(g.origin, g.index, place([from[0] + dx, from[1] + dy])))
        }
        return
      }
      case 'wall-body': {
        const target = snapIf([g.origin.a[0] + p[0] - g.grab[0], g.origin.a[1] + p[1] - g.grab[1]])
        const walls = [...drawing.walls]
        walls[g.index] = translateWall(g.origin, target[0] - g.origin.a[0], target[1] - g.origin.a[1])
        setDrawing({ ...drawing, walls })
        return
      }
      case 'wall-end': {
        const target = place(p)
        const walls = drawing.walls.map((w, i) => {
          const hit = g.ends.filter((end) => end.index === i)
          if (hit.length === 0) return w
          return hit.reduce((acc, end) => ({ ...acc, [end.end]: target }), w)
        })
        setDrawing({ ...drawing, walls })
        return
      }
      case 'label': {
        const [x, y] = snapIf([g.origin.x + p[0] - g.grab[0], g.origin.y + p[1] - g.grab[1]])
        const labels = [...drawing.labels]
        labels[g.index] = { ...g.origin, x, y }
        setDrawing({ ...drawing, labels })
        if (!g.moved) setGesture({ ...g, moved: true })
        return
      }
    }
  }

  function onSurfacePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const g = gesture
    if (surface?.hasPointerCapture(e.pointerId)) surface.releasePointerCapture(e.pointerId)
    if (!g) return
    setGesture(null)
    const p = toNorm(e)

    switch (g.kind) {
      case 'wall-press': {
        const travelled = Math.hypot(e.clientX - g.client[0], e.clientY - g.client[1])
        // The press that started a chain only adds a wall if it was a drag;
        // every later press adds one wherever it lands.
        if (g.startedChain && travelled < CLICK_SLOP_PX) return
        const from = chain[chain.length - 1]
        if (!from) return
        const to = place(p, { from, free: e.shiftKey })
        if (distanceFt(from, to, frame) < MIN_WALL_FT) {
          // A second click on the last corner is a double click: stop.
          if (!g.startedChain) endChain()
          return
        }
        change({ ...drawing, walls: [...drawing.walls, { a: from, b: to, kind: 'wall' }] })
        // Back where the chain started: the room is closed, stop drawing.
        if (chain.length > 1 && samePoint(to, chain[0])) endChain()
        else setChain([...chain, to])
        return
      }
      case 'rect': {
        if (g.tool === 'room') {
          const walls = roomWalls(g.start, g.current, frame)
          if (!walls) return
          change({ ...drawing, walls: [...drawing.walls, ...walls] })
          // Straight on to naming it, which is the next thing anyone does.
          setLabelDraft({
            index: null,
            x: (g.start[0] + g.current[0]) / 2,
            y: (g.start[1] + g.current[1]) / 2,
            text: '',
          })
        } else {
          const polygon = rectFromDrag(g.start, g.current)
          if (polygon) {
            setError(null)
            setEditing({ kind: 'new', polygon, template: TEMPLATE_FOR_TOOL.closet })
          }
        }
        return
      }
      case 'line': {
        if (distanceFt(g.start, g.current, frame) < MIN_WALL_FT) return
        change({ ...drawing, walls: [...drawing.walls, { a: g.start, b: g.current, kind: g.tool }] })
        return
      }
      case 'zone': {
        const zone = local.find((z) => z.id === g.zoneId)
        if (zone) commitZone(zone.id, zone.polygon)
        return
      }
      case 'wall-body':
      case 'wall-end':
        if (g.before !== drawing) change(drawing, g.before)
        return
      case 'label':
        if (g.moved) change(drawing, g.before)
        return
    }
  }

  function onSurfaceClick(e: React.MouseEvent<HTMLDivElement>) {
    if (formOpen || tool !== 'shape') return
    // A double click fires click(detail 1) then click(detail 2). The first has
    // already placed the closing point, which closeDraft dedupes.
    if (e.detail >= 2) {
      finishDraft()
      return
    }
    setDraft((d) => [...d, snapIf(toNorm(e))])
  }

  /* ------------------------- starting a select drag ------------------------ */

  function grabWall(index: number, e: React.PointerEvent) {
    if (tool !== 'select' || formOpen) return
    e.stopPropagation()
    e.preventDefault()
    capture(e)
    setSelection({ kind: 'wall', index })
    const wall = drawing.walls[index]
    setGesture({ kind: 'wall-body', index, grab: toNorm(e), origin: wall, before: drawing })
  }

  /**
   * Drag one end of the selected wall. Every wall end sitting on the same
   * point moves with it, so dragging a room's corner keeps both walls joined.
   */
  function grabWallEnd(index: number, end: 'a' | 'b', e: React.PointerEvent) {
    e.stopPropagation()
    e.preventDefault()
    capture(e)
    const origin = drawing.walls[index][end]
    const ends = drawing.walls.flatMap((w, i) => [
      ...(samePoint(w.a, origin) ? [{ index: i, end: 'a' as const }] : []),
      ...(samePoint(w.b, origin) ? [{ index: i, end: 'b' as const }] : []),
    ])
    setGesture({ kind: 'wall-end', ends, origin, before: drawing })
  }

  function grabLabel(index: number, e: React.PointerEvent) {
    if (tool !== 'select' || formOpen) return
    e.stopPropagation()
    e.preventDefault()
    capture(e)
    setSelection({ kind: 'label', index })
    setGesture({ kind: 'label', index, grab: toNorm(e), origin: drawing.labels[index], before: drawing, moved: false })
  }

  function grabZone(zone: EditorZone, e: React.PointerEvent) {
    if (tool !== 'select' || formOpen) return
    e.stopPropagation()
    setSelection({ kind: 'zone', id: zone.id })
    const p = toNorm(e)
    // Section 5.3: the whole polygon only moves with a modifier held, so that
    // on touch, where there is no modifier, a drag is always a corner drag.
    const wantsBody = e.altKey || e.metaKey
    const corner = wantsBody ? null : nearestVertex(zone.polygon, p, VERTEX_GRAB_PX, px.w, px.h)
    if (corner === null && !wantsBody) return
    e.preventDefault()
    capture(e)
    setGesture({ kind: 'zone', zoneId: zone.id, part: corner === null ? 'body' : 'vertex', index: corner ?? -1, grab: p, origin: zone.polygon })
  }

  function grabZoneCorner(zone: EditorZone, index: number, e: React.PointerEvent) {
    e.preventDefault()
    e.stopPropagation()
    capture(e)
    setGesture({ kind: 'zone', zoneId: zone.id, part: 'vertex', index, grab: toNorm(e), origin: zone.polygon })
  }

  function nudgeZoneCorner(zone: EditorZone, index: number, dx: number, dy: number) {
    const from = zone.polygon[index]
    if (!from) return
    const next = replaceVertex(zone.polygon, index, [from[0] + dx, from[1] + dy])
    setPolygon(zone.id, next)
    commitZoneSoon(zone.id, next)
  }

  /* -------------------------------- saving -------------------------------- */

  function saveZoneForm(form: { name: string; roomLabel: string; code: string; template: ClosetTemplateId }) {
    if (!editing) return
    const subject = editing
    setError(null)
    setNotice(null)
    startSaving(async () => {
      const result =
        subject.kind === 'new'
          ? await createZone({
            floorId,
            name: form.name,
            roomLabel: form.roomLabel || null,
            code: form.code || null,
            polygon: subject.polygon,
            template: form.template,
          })
          : await updateZoneMeta({
            id: subject.zone.id,
            name: form.name,
            roomLabel: form.roomLabel || null,
            code: form.code || null,
          })

      if (!result.ok) {
        setError(result.error)
        return
      }
      if (subject.kind === 'new') {
        const created = result.data as { id: string; warning?: string }
        const zone: EditorZone = {
          id: created.id,
          name: form.name,
          roomLabel: form.roomLabel || null,
          code: form.code || null,
          polygon: subject.polygon,
        }
        setAcked((current) => new Map(current).set(created.id, subject.polygon))
        setLocal((current) => [...current, zone])
        setSelection({ kind: 'zone', id: created.id })
        if (created.warning) setError(created.warning)
        else setNotice(`${form.name} added.`)
        // Back to picking, so the next press selects rather than draws again.
        setTool('select')
      } else {
        setLocal((current) => current.map((z) =>
          z.id === subject.zone.id
            ? { ...z, name: form.name, roomLabel: form.roomLabel || null, code: form.code || null }
            : z))
      }
      setEditing(null)
    })
  }

  function removeZone(zone: EditorZone) {
    const confirmed = window.confirm(
      `Delete ${zone.name}? Its shelves and containers go too. If it still has items in it, you will be asked to move them first.`,
    )
    if (!confirmed) return
    setError(null)
    startSaving(async () => {
      const result = await deleteZone({ id: zone.id })
      if (!result.ok) {
        setError(result.error)
        return
      }
      setAcked((current) => {
        const next = new Map(current)
        next.delete(zone.id)
        return next
      })
      setLocal((current) => current.filter((z) => z.id !== zone.id))
      setSelection(null)
      setEditing(null)
    })
  }

  function saveLabel(draftLabel: LabelDraft) {
    const text = draftLabel.text.trim().slice(0, 40)
    setLabelDraft(null)
    if (draftLabel.index === null) {
      if (!text) return
      change({ ...drawing, labels: [...drawing.labels, { x: draftLabel.x, y: draftLabel.y, text }] })
      return
    }
    const labels = [...drawing.labels]
    if (!text) labels.splice(draftLabel.index, 1)
    else labels[draftLabel.index] = { ...labels[draftLabel.index], text }
    change({ ...drawing, labels })
  }

  /* -------------------------------- render -------------------------------- */

  const grid = useMemo(() => gridLines(frame), [frame])
  const rectPreview = gesture?.kind === 'rect' ? rectPolygon(gesture.start, gesture.current) : null
  const linePreview = gesture?.kind === 'line' ? gesture : null
  const chainEnd = chain[chain.length - 1]
  const wallPreview = tool === 'wall' && chainEnd && hover ? { a: chainEnd, b: hover } : null

  // The live measurement, shown next to the pointer while drawing.
  let measure: { at: Point; text: string } | null = null
  if (wallPreview) {
    measure = { at: wallPreview.b, text: formatFeet(wallLengthFt(wallPreview, frame)) }
  } else if (linePreview) {
    measure = { at: linePreview.current, text: formatFeet(distanceFt(linePreview.start, linePreview.current, frame)) }
  } else if (gesture?.kind === 'rect') {
    const w = Math.abs(gesture.current[0] - gesture.start[0]) * frame.widthFt
    const d = Math.abs(gesture.current[1] - gesture.start[1]) * frame.depthFt
    measure = { at: gesture.current, text: `${formatFeet(w)} × ${formatFeet(d)}` }
  } else if (selectedWall) {
    measure = {
      at: [(selectedWall.a[0] + selectedWall.b[0]) / 2, (selectedWall.a[1] + selectedWall.b[1]) / 2],
      text: formatFeet(wallLengthFt(selectedWall, frame)),
    }
  }

  const cursor = formOpen ? 'default' : tool === 'select' ? 'default' : tool === 'label' ? 'text' : 'crosshair'
  const zonesInteractive = tool === 'select' && !formOpen

  return (
    <div>
      {/* ------------------------------ toolbar ------------------------------ */}
      <div className="planbar surface mb-2 flex flex-wrap items-center gap-1 p-1.5" role="toolbar" aria-label="Drawing tools">
        {TOOLS.map((t) => (
          <button
            key={t}
            type="button"
            className="toolbtn"
            aria-pressed={tool === t}
            title={`${TOOL_INFO[t].name} (${TOOL_INFO[t].key.toUpperCase()})`}
            onClick={() => pickTool(t)}
          >
            {TOOL_INFO[t].name}
            <kbd className="mono">{TOOL_INFO[t].key.toUpperCase()}</kbd>
          </button>
        ))}

        <span className="mx-1 hidden h-6 border-l sm:inline-block" style={{ borderColor: 'var(--hair)' }} aria-hidden="true" />

        <button type="button" className="toolbtn" aria-pressed={snap} onClick={() => setSnap((s) => !s)}
                title="Snap to the half foot grid (G)">
          Snap <kbd className="mono">G</kbd>
        </button>
        <button type="button" className="toolbtn" onClick={undo} disabled={past.length === 0} title="Undo (Cmd or Ctrl Z)">
          Undo
        </button>
        <button type="button" className="toolbtn" onClick={redo} disabled={future.length === 0} title="Redo (Shift Cmd Z)">
          Redo
        </button>

        {draft.length > 0 && (
          <>
            <button type="button" className="toolbtn" onClick={finishDraft} disabled={draft.length < 3}>Close shape</button>
            <button type="button" className="toolbtn" onClick={cancelDrawing}>Cancel</button>
          </>
        )}
        {chain.length > 0 && (
          <button type="button" className="toolbtn" onClick={endChain}>Stop drawing</button>
        )}
      </div>

      <p id={hintId} className="mono muted mb-2 text-[10px] leading-snug">{TOOL_INFO[tool].hint}</p>

      {/* ------------------------------ surface ------------------------------ */}
      <div
        ref={setSurface}
        className={`plan relative w-full select-none ${planUrl ? '' : 'plan-sheet'}`}
        data-tool={tool}
        style={{ aspectRatio: String(frame.ratio), touchAction: 'none', cursor }}
        onPointerDown={onSurfacePointerDown}
        onPointerMove={onSurfacePointerMove}
        onPointerUp={onSurfacePointerUp}
        onPointerCancel={() => setGesture(null)}
        onPointerLeave={() => { if (!gesture) setHover(null) }}
        onClick={onSurfaceClick}
        onDoubleClick={() => { if (tool === 'wall') endChain() }}
      >
        {planUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- signed Storage URL, 1h expiry, not a static asset
          <img
            src={planUrl}
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full object-fill"
            style={{ opacity: 0.6 }}
            draggable={false}
          />
        )}

        <svg
          viewBox="0 0 1 1"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
          role="group"
          aria-label="Floor plan, editable"
          aria-describedby={hintId}
        >
          <g className="plan-grid" aria-hidden="true">
            {grid.x.map((l) => <line key={`x${l.at}`} className={l.major ? 'major' : undefined} x1={l.at} y1={0} x2={l.at} y2={1} />)}
            {grid.y.map((l) => <line key={`y${l.at}`} className={l.major ? 'major' : undefined} x1={0} y1={l.at} x2={1} y2={l.at} />)}
          </g>

          {decorated.map((z) => {
            const isSelected = selection?.kind === 'zone' && selection.id === z.id
            return (
              <g
                key={z.id}
                className="zone"
                data-selected={isSelected}
                tabIndex={zonesInteractive ? 0 : -1}
                role="button"
                aria-label={`${z.name}${z.code ? `, ${z.code}` : ''}, ${z.polygon.length} corners`}
                aria-pressed={isSelected}
                style={{ pointerEvents: zonesInteractive ? 'auto' : 'none' }}
                onPointerDown={(e) => grabZone(z, e)}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setSelection({ kind: 'zone', id: z.id })
                  }
                }}
              >
                <polygon className="body" points={points(z.polygon)} />
                <polygon className="hitarea" points={points(z.hit)} />
              </g>
            )
          })}

          {/* Walls above closets, so a closet drawn inside a room never hides its walls. */}
          <PlanWalls
            walls={drawing.walls}
            selectedIndex={selection?.kind === 'wall' ? selection.index : null}
            onWallPointerDown={tool === 'select' && !formOpen ? grabWall : undefined}
          />

          {/* Previews of what is being drawn. */}
          {wallPreview && <line className="preview" x1={wallPreview.a[0]} y1={wallPreview.a[1]} x2={wallPreview.b[0]} y2={wallPreview.b[1]} />}
          {linePreview && (
            <line className="preview" x1={linePreview.start[0]} y1={linePreview.start[1]}
                  x2={linePreview.current[0]} y2={linePreview.current[1]} />
          )}
          {rectPreview && <polygon className="preview" points={points(rectPreview)} />}
          {draft.length > 0 && (
            <polyline className="preview" points={points(hover ? [...draft, hover] : draft)} style={{ fill: 'none' }} />
          )}
        </svg>

        {/* HTML overlay: names, handles and the live measurement. */}
        <div className="pointer-events-none absolute inset-0">
          {decorated.map((z) => (
            <span
              key={z.id}
              className="zonelabel absolute whitespace-nowrap text-[11px] leading-none"
              style={{
                left: `${z.label[0] * 100}%`,
                top: `${z.label[1] * 100}%`,
                transform: 'translate(-50%, -50%)',
                fontWeight: selection?.kind === 'zone' && selection.id === z.id ? 600 : 400,
              }}
              aria-hidden="true"
            >
              {z.name}
            </span>
          ))}

          {drawing.labels.map((label, i) => (
            <button
              key={i}
              type="button"
              className="roomname editable absolute whitespace-nowrap"
              data-selected={selection?.kind === 'label' && selection.index === i}
              style={{
                left: `${label.x * 100}%`,
                top: `${label.y * 100}%`,
                transform: 'translate(-50%, -50%)',
                pointerEvents: tool === 'select' && !formOpen ? 'auto' : 'none',
                visibility: labelDraft?.index === i ? 'hidden' : undefined,
              }}
              aria-label={`Room name ${label.text}. Double click to rename.`}
              onPointerDown={(e) => grabLabel(i, e)}
              onDoubleClick={(e) => {
                e.stopPropagation()
                setLabelDraft({ index: i, x: label.x, y: label.y, text: label.text })
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {label.text}
            </button>
          ))}

          {/* Placed wall corners and polygon corners, so it is clear what is pinned. */}
          {[...chain, ...draft].map((p, i) => (
            <span
              key={`dot-${i}`}
              className="absolute block rounded-full"
              style={{
                left: `${p[0] * 100}%`, top: `${p[1] * 100}%`,
                width: 8, height: 8, marginLeft: -4, marginTop: -4,
                background: 'var(--accent-line)',
              }}
              aria-hidden="true"
            />
          ))}

          {/* Where the next click lands, once snapped. */}
          {hover && tool !== 'select' && !gesture && (
            <span
              className="absolute block rounded-full"
              style={{
                left: `${hover[0] * 100}%`, top: `${hover[1] * 100}%`,
                width: 10, height: 10, marginLeft: -5, marginTop: -5,
                border: '2px solid var(--accent-line)',
              }}
              aria-hidden="true"
            />
          )}

          {measure && (
            <span
              className="measure mono absolute whitespace-nowrap"
              style={{ left: `${measure.at[0] * 100}%`, top: `${measure.at[1] * 100}%` }}
              role="status"
            >
              {measure.text}
            </span>
          )}

          {selectedWall && selection?.kind === 'wall' && tool === 'select' && (['a', 'b'] as const).map((end) => (
            <Handle
              key={end}
              at={selectedWall[end]}
              label={`End ${end === 'a' ? 1 : 2} of the selected ${selectedWall.kind}. Drag to move it.`}
              onPointerDown={(e) => grabWallEnd(selection.index, end, e)}
            />
          ))}

          {/* Only the selected zone gets corner handles, so 44 px targets on
              neighbouring zones never overlap and steal each other's drags. */}
          {selectedZone && tool === 'select' && selectedZone.polygon.map((p, i) => (
            <Handle
              key={`${selectedZone.id}-${i}`}
              at={p}
              label={`${selectedZone.name}, corner ${i + 1} of ${selectedZone.polygon.length}. Arrow keys move it.`}
              onPointerDown={(e) => grabZoneCorner(selectedZone, i, e)}
              onKeyDown={(e) => {
                const step = e.shiftKey ? NUDGE_COARSE : NUDGE
                const by: Record<string, Point> = {
                  ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step],
                }
                const delta = by[e.key]
                if (!delta) return
                e.preventDefault()
                e.stopPropagation()
                nudgeZoneCorner(selectedZone, i, delta[0], delta[1])
              }}
            />
          ))}

          {labelDraft && (
            <LabelInput
              key={`${labelDraft.index}-${labelDraft.x}-${labelDraft.y}`}
              draft={labelDraft}
              onDone={saveLabel}
              onCancel={() => setLabelDraft(null)}
            />
          )}
        </div>
      </div>

      {/* --------------------------- status and forms -------------------------- */}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="mono muted text-[10px]">
          {formatFeet(frame.widthFt)} × {formatFeet(frame.depthFt)} · {drawing.walls.length}{' '}
          {drawing.walls.length === 1 ? 'line' : 'lines'} · {local.length} {local.length === 1 ? 'storage area' : 'storage areas'}
        </p>
        <p className="mono text-[10px]" role="status" style={{ color: saveState === 'error' ? 'var(--err)' : 'var(--muted)' }}>
          {saveState === 'saved' && 'Saved'}
          {saveState === 'waiting' && 'Unsaved changes'}
          {saveState === 'saving' && 'Saving'}
          {saveState === 'error' && 'Not saved'}
          {saving && ' · saving closet'}
        </p>
      </div>

      {error && <p role="alert" className="mt-2 text-sm" style={{ color: 'var(--err)' }}>{error}</p>}
      {notice && !error && <p role="status" className="mt-2 text-sm" style={{ color: 'var(--ok)' }}>{notice}</p>}

      {editing && (
        <ZoneForm
          key={editing.kind === 'new' ? 'new' : editing.zone.id}
          subject={editing}
          saving={saving}
          onSave={saveZoneForm}
          onCancel={() => setEditing(null)}
        />
      )}

      {!editing && selectedZone && (
        <div className="surface mt-3 flex flex-wrap items-center gap-2 p-3">
          <p className="eyebrow">Selected</p>
          <p className="zonename mr-auto text-[15px]">{selectedZone.name}</p>
          <Link className="btn primary no-underline" href={`/setup/zone/${selectedZone.id}`}>
            Edit shelves
          </Link>
          <button type="button" className="btn" onClick={() => setEditing({ kind: 'existing', zone: selectedZone })}>
            Rename
          </button>
          <button type="button" className="btn" style={{ color: 'var(--err)' }}
                  onClick={() => removeZone(selectedZone)} disabled={saving}>
            Delete
          </button>
        </div>
      )}

      {(selectedWall || selectedLabel) && (
        <div className="surface mt-3 flex flex-wrap items-center gap-2 p-3">
          <p className="eyebrow">Selected</p>
          <p className="mr-auto text-sm">
            {selectedWall && `${selectedWall.kind === 'wall' ? 'Wall' : selectedWall.kind === 'door' ? 'Door' : 'Window'}, ${formatFeet(wallLengthFt(selectedWall, frame))}`}
            {selectedLabel && `Room name “${selectedLabel.text}”`}
          </p>
          {selectedWall && selection?.kind === 'wall' && (
            <label className="flex items-center gap-1.5 text-sm">
              <span className="eyebrow">Type</span>
              <select
                className="field"
                style={{ width: 'auto', padding: '4px 8px' }}
                value={selectedWall.kind}
                onChange={(e) => {
                  const walls = [...drawing.walls]
                  walls[selection.index] = { ...selectedWall, kind: e.target.value as WallKind }
                  change({ ...drawing, walls })
                }}
              >
                <option value="wall">Wall</option>
                <option value="door">Door</option>
                <option value="window">Window</option>
              </select>
            </label>
          )}
          {selectedLabel && selection?.kind === 'label' && (
            <button type="button" className="btn" onClick={() =>
              setLabelDraft({ index: selection.index, x: selectedLabel.x, y: selectedLabel.y, text: selectedLabel.text })}>
              Rename
            </button>
          )}
          <button type="button" className="btn" style={{ color: 'var(--err)' }} onClick={deleteSelection}>
            Delete
          </button>
        </div>
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------- */

/** A 44 px round grab handle on a point of the plan. */
function Handle({ at, label, onPointerDown, onKeyDown }: {
  at: Point
  label: string
  onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => void
  onKeyDown?: (e: React.KeyboardEvent<HTMLButtonElement>) => void
}) {
  return (
    <button
      type="button"
      className="pointer-events-auto absolute grid place-items-center rounded-full"
      style={{
        left: `${at[0] * 100}%`,
        top: `${at[1] * 100}%`,
        width: TOUCH_MIN_PX,
        height: TOUCH_MIN_PX,
        marginLeft: -TOUCH_MIN_PX / 2,
        marginTop: -TOUCH_MIN_PX / 2,
        background: 'transparent',
        border: 0,
        padding: 0,
        cursor: 'move',
        touchAction: 'none',
      }}
      aria-label={label}
      onPointerDown={onPointerDown}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={onKeyDown}
    >
      <span
        aria-hidden="true"
        className="block rounded-full"
        style={{ width: 11, height: 11, background: 'var(--field-bg)', border: '2px solid var(--accent-line)' }}
      />
    </button>
  )
}

/** The text box for a room name, placed where the name will sit. */
function LabelInput({ draft, onDone, onCancel }: {
  draft: LabelDraft
  onDone: (d: LabelDraft) => void
  onCancel: () => void
}) {
  const [text, setText] = useState(draft.text)
  return (
    <form
      className="pointer-events-auto absolute"
      style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%`, transform: 'translate(-50%, -50%)' }}
      onSubmit={(e) => { e.preventDefault(); onDone({ ...draft, text }) }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <input
        className="field mono"
        style={{ width: 160, padding: '4px 8px', fontSize: 12, textAlign: 'center' }}
        value={text}
        maxLength={40}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => onDone({ ...draft, text })}
        onKeyDown={(e) => {
          if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel() }
        }}
        placeholder="Room name"
        aria-label="Room name"
        autoFocus
      />
    </form>
  )
}

type FormProps = {
  subject: Editing
  saving: boolean
  onSave: (values: { name: string; roomLabel: string; code: string; template: ClosetTemplateId }) => void
  onCancel: () => void
}

/**
 * Section 5.3: name, room label and short code in one inline form, shown the
 * moment a shape closes. A new zone also picks what kind of storage it is,
 * which sets up its walls and shelves so it is usable straight away.
 * A new zone does not exist until this is saved, so cancelling throws the
 * shape away rather than leaving an unnamed row.
 */
function ZoneForm({ subject, saving, onSave, onCancel }: FormProps) {
  const zone = subject.kind === 'existing' ? subject.zone : null
  const [name, setName] = useState(zone?.name ?? '')
  const [roomLabel, setRoomLabel] = useState(zone?.roomLabel ?? '')
  const [code, setCode] = useState(zone?.code ?? '')
  const [template, setTemplate] = useState<ClosetTemplateId>(subject.kind === 'new' ? subject.template : 'blank')
  const ids = useId()

  return (
    <form
      className="surface mt-3 p-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        onSave({ name: name.trim(), roomLabel: roomLabel.trim(), code: code.trim(), template })
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          onCancel()
        }
      }}
    >
      <p className="eyebrow mb-2">{zone ? 'Edit storage area' : 'New storage area'}</p>

      <div className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr]">
        <div>
          <label className="eyebrow" htmlFor={`${ids}-name`}>Name</label>
          <input id={`${ids}-name`} className="field mt-1" value={name} onChange={(e) => setName(e.target.value)}
                 placeholder="Entry closet" autoFocus autoComplete="off" required />
        </div>
        <div>
          <label className="eyebrow" htmlFor={`${ids}-room`}>Room</label>
          <input id={`${ids}-room`} className="field mt-1" value={roomLabel} onChange={(e) => setRoomLabel(e.target.value)}
                 placeholder="Entry" autoComplete="off" />
        </div>
        <div>
          <label className="eyebrow" htmlFor={`${ids}-code`}>Code</label>
          <input id={`${ids}-code`} className="field mt-1 mono" value={code} onChange={(e) => setCode(e.target.value)}
                 placeholder="A1" autoComplete="off" />
        </div>
      </div>

      {!zone && (
        <fieldset className="mt-3">
          <legend className="eyebrow mb-1">What kind of storage</legend>
          <div className="grid gap-1.5 sm:grid-cols-3">
            {CLOSET_TEMPLATE_IDS.map((id) => (
              <label key={id} className="choice" data-checked={template === id}>
                <input type="radio" name={`${ids}-template`} className="sr-only" value={id}
                       checked={template === id} onChange={() => setTemplate(id)} />
                <span className="block text-sm font-medium">{CLOSET_TEMPLATES[id].label}</span>
                <span className="muted block text-xs">{CLOSET_TEMPLATES[id].blurb}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="mt-3 flex gap-2">
        <button type="submit" className="btn primary" disabled={saving || !name.trim()}>
          {zone ? 'Save' : 'Add storage area'}
        </button>
        <button type="button" className="btn" onClick={onCancel} disabled={saving}>Cancel</button>
      </div>
    </form>
  )
}
