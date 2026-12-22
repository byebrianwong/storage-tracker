import type { ContainerKind, MoveTarget, ZoneSide, ZoneWithLayout } from '@/lib/types'

/**
 * Closet sides: the walls of a closet that hold storage.
 *
 * Everything here is pure, so the editor and the viewer share one set of rules
 * and the rules are unit tested without a DOM.
 */

/** Id of the stand-in side for a zone that has no side rows (demo, old data). */
export const IMPLICIT_SIDE_ID = 'all'

type Shelf = ZoneWithLayout['shelves'][number]
type Container = Shelf['containers'][number]

/**
 * The zone's sides in display order: left to right as you face into the
 * closet. A zone with no side rows gets one stand-in side holding every shelf.
 */
export function orderedSides(zone: ZoneWithLayout): ZoneSide[] {
  if (zone.sides.length === 0) {
    return [{
      id: IMPLICIT_SIDE_ID, zone_id: zone.id, name: 'Back', position: 0, grid_cols: zone.grid_cols,
    }]
  }
  return [...zone.sides].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
}

/**
 * The zone narrowed to one side: only that side's shelves, and `grid_cols` set
 * to that side's column count.
 *
 * This is what lets the elevation layout and renderer stay unaware of sides:
 * they keep drawing "a zone", and this decides which wall of it they see. An
 * unknown id falls back to the first side rather than drawing nothing.
 */
export function sideView(zone: ZoneWithLayout, sideId: string | null | undefined): ZoneWithLayout {
  const sides = orderedSides(zone)
  const side = sides.find((s) => s.id === sideId) ?? sides[0]
  const shelves = side.id === IMPLICIT_SIDE_ID
    ? zone.shelves
    : zone.shelves.filter((s) => s.side_id === side.id)
  return { ...zone, grid_cols: side.grid_cols, shelves }
}

/** The side a container sits on, or null if it is not in this zone. */
export function sideOfContainer(zone: ZoneWithLayout, containerId: string): string | null {
  const shelf = zone.shelves.find((s) => s.containers.some((c) => c.id === containerId))
  if (!shelf) return null
  if (zone.sides.length === 0) return IMPLICIT_SIDE_ID
  return shelf.side_id
}

/**
 * The shelf name to show people. With one side it is the shelf name. With
 * several, "Top shelf" is ambiguous, so the side goes first: "Left / Top shelf".
 * Matches shelf_display_name() in the database, which search and Notion use.
 */
export function shelfDisplayName(
  zone: { sides: Pick<ZoneSide, 'id' | 'name'>[] },
  shelf: Pick<Shelf, 'name' | 'side_id'>,
): string {
  if (zone.sides.length < 2) return shelf.name
  const side = zone.sides.find((s) => s.id === shelf.side_id)
  return side ? `${side.name} / ${shelf.name}` : shelf.name
}

/** The parts of a zone that moveTargetsOf reads. */
export type TargetZone = {
  id: string
  name: string
  sides: Pick<ZoneSide, 'id' | 'name' | 'position'>[]
  shelves: (Pick<Shelf, 'name' | 'side_id' | 'row_index'> & {
    containers: Pick<Container, 'id' | 'label' | 'col_start'>[]
  })[]
}

/**
 * Every box in these zones as a place to move an item to. Zones keep the order
 * given. Inside a zone the boxes go wall by wall, top shelf first, left to
 * right, which is the order they are drawn in.
 */
export function moveTargetsOf(zones: TargetZone[]): MoveTarget[] {
  return zones.flatMap((zone) => {
    const wall = new Map(zone.sides.map((side) => [side.id, side.position]))
    return [...zone.shelves]
      .sort((a, b) => (wall.get(a.side_id) ?? 0) - (wall.get(b.side_id) ?? 0) || a.row_index - b.row_index)
      .flatMap((shelf) => [...shelf.containers]
        .sort((a, b) => a.col_start - b.col_start)
        .map((c) => ({
          id: c.id,
          label: c.label,
          shelfName: shelfDisplayName(zone, shelf),
          zoneId: zone.id,
          zoneName: zone.name,
        })))
  })
}

/* -------------------------------------------------------------------------- */
/* The small top-down sketch of which wall you are looking at                  */
/* -------------------------------------------------------------------------- */

export type WallSlot = 'left' | 'back' | 'right' | 'front'

/** Line for each wall slot in a unit square seen from above, door at the bottom. */
export const SLOT_LINES: Record<WallSlot, [number, number, number, number]> = {
  left: [0, 1, 0, 0],
  back: [0, 0, 1, 0],
  right: [1, 0, 1, 1],
  front: [1, 1, 0, 1],
}

const SLOT_WORDS: [WallSlot, RegExp][] = [
  ['left', /\bleft\b/i],
  ['right', /\bright\b/i],
  ['back', /\b(back|rear|main)\b/i],
  ['front', /\b(front|door)\b/i],
]

/**
 * Which wall of the sketch each side is drawn on.
 *
 * Names decide first, because "Left" and "Right" mean something and the
 * editor's own buttons use those names. Sides with other names take the free
 * slots, back first, so a closet with one oddly named side still shows a back
 * wall. At most four sides exist, so there is always a slot.
 */
export function wallSlots(sides: Pick<ZoneSide, 'id' | 'name'>[]): Record<string, WallSlot> {
  const taken = new Set<WallSlot>()
  const out: Record<string, WallSlot> = {}
  for (const side of sides) {
    const hit = SLOT_WORDS.find(([slot, re]) => re.test(side.name) && !taken.has(slot))
    if (hit) {
      out[side.id] = hit[0]
      taken.add(hit[0])
    }
  }
  const order: WallSlot[] = ['back', 'left', 'right', 'front']
  for (const side of sides) {
    if (out[side.id]) continue
    const free = order.find((slot) => !taken.has(slot))
    if (!free) continue
    out[side.id] = free
    taken.add(free)
  }
  return out
}

/* -------------------------------------------------------------------------- */
/* Column arithmetic for the editor                                            */
/* -------------------------------------------------------------------------- */

export type Span = { start: number; span: number }

/**
 * Split a whole shelf into `count` containers as evenly as whole columns
 * allow. Wider pieces go first: 12 columns in 5 is 3, 3, 2, 2, 2.
 */
export function evenSpans(cols: number, count: number): Span[] {
  const n = Math.max(1, Math.min(Math.floor(count), cols))
  const base = Math.floor(cols / n)
  const extra = cols % n
  const out: Span[] = []
  let start = 0
  for (let i = 0; i < n; i++) {
    const span = base + (i < extra ? 1 : 0)
    out.push({ start, span })
    start += span
  }
  return out
}

/** The empty runs on a shelf, left to right. */
export function freeRuns(containers: Pick<Container, 'col_start' | 'col_span'>[], cols: number): Span[] {
  const used = new Array<boolean>(cols).fill(false)
  for (const c of containers) {
    for (let i = c.col_start; i < c.col_start + c.col_span && i < cols; i++) {
      if (i >= 0) used[i] = true
    }
  }
  const runs: Span[] = []
  let i = 0
  while (i < cols) {
    if (used[i]) { i++; continue }
    const start = i
    while (i < cols && !used[i]) i++
    runs.push({ start, span: i - start })
  }
  return runs
}

/**
 * Where a container of `span` columns fits on a shelf: the first empty run
 * that is wide enough, else the widest empty run, shrunk to fit. Null when
 * the shelf is full.
 */
export function placeOnShelf(
  containers: Pick<Container, 'col_start' | 'col_span'>[],
  cols: number,
  span: number,
): Span | null {
  const runs = freeRuns(containers, cols)
  if (runs.length === 0) return null
  const fits = runs.find((r) => r.span >= span)
  if (fits) return { start: fits.start, span }
  const widest = runs.reduce((a, b) => (b.span > a.span ? b : a))
  return { start: widest.start, span: widest.span }
}

/**
 * Whether a container may occupy [start, start + span) on a shelf, ignoring
 * the container with id `ignoreId` (the one being moved).
 */
export function fitsOnShelf(
  containers: Pick<Container, 'id' | 'col_start' | 'col_span'>[],
  cols: number,
  start: number,
  span: number,
  ignoreId?: string,
): boolean {
  if (start < 0 || span < 1 || start + span > cols) return false
  return containers.every((c) =>
    c.id === ignoreId || c.col_start + c.col_span <= start || start + span <= c.col_start)
}

/**
 * A fresh container label for this zone: "A1-3" when the zone has a code,
 * "Bin 3" when it does not. Uses the smallest number not already taken, so
 * labels stay short after deletions.
 */
export function nextLabel(zone: Pick<ZoneWithLayout, 'code' | 'shelves'>, taken: string[] = []): string {
  const prefix = zone.code ? `${zone.code}-` : 'Bin '
  const labels = new Set([
    ...zone.shelves.flatMap((s) => s.containers.map((c) => c.label)),
    ...taken,
  ])
  let n = 1
  while (labels.has(`${prefix}${n}`)) n++
  return `${prefix}${n}`
}

/* -------------------------------------------------------------------------- */
/* Closet templates                                                            */
/* -------------------------------------------------------------------------- */

export type TemplateShelf = {
  name: string
  height: number
  /** Containers to create on this shelf, split evenly across its width. */
  fill?: { kind: ContainerKind; count: number; label: string }
}

export type TemplateSide = { name: string; cols: number; shelves: TemplateShelf[] }

export const CLOSET_TEMPLATE_IDS = [
  'reach_in', 'walk_in', 'shelving', 'cabinet', 'drawers', 'blank',
] as const
export type ClosetTemplateId = (typeof CLOSET_TEMPLATE_IDS)[number]

const hanging: TemplateShelf[] = [
  { name: 'Top shelf', height: 1 },
  { name: 'Hanging rod', height: 2, fill: { kind: 'rod', count: 1, label: 'Rod' } },
  { name: 'Floor', height: 1 },
]

export const CLOSET_TEMPLATES: Record<ClosetTemplateId, { label: string; blurb: string; sides: TemplateSide[] }> = {
  reach_in: {
    label: 'Reach-in closet',
    blurb: 'One wall: top shelf, hanging rod, floor',
    sides: [{ name: 'Back', cols: 12, shelves: hanging }],
  },
  walk_in: {
    label: 'Walk-in closet',
    blurb: 'Left, back and right walls, each with its own shelves',
    sides: [
      { name: 'Left', cols: 12, shelves: hanging },
      { name: 'Back', cols: 12, shelves: [
        { name: 'Top shelf', height: 1 },
        { name: 'Shelf 2', height: 1 },
        { name: 'Shelf 1', height: 1 },
        { name: 'Floor', height: 1 },
      ] },
      { name: 'Right', cols: 12, shelves: hanging },
    ],
  },
  shelving: {
    label: 'Open shelving',
    blurb: 'Four shelves, empty',
    sides: [{ name: 'Back', cols: 12, shelves: [
      { name: 'Shelf 4', height: 1 },
      { name: 'Shelf 3', height: 1 },
      { name: 'Shelf 2', height: 1 },
      { name: 'Shelf 1', height: 1 },
    ] }],
  },
  cabinet: {
    label: 'Cabinet',
    blurb: 'Upper and lower, two doors each',
    sides: [{ name: 'Front', cols: 12, shelves: [
      { name: 'Upper', height: 1, fill: { kind: 'cabinet', count: 2, label: 'Upper door' } },
      { name: 'Lower', height: 1, fill: { kind: 'cabinet', count: 2, label: 'Lower door' } },
    ] }],
  },
  drawers: {
    label: 'Dresser or drawers',
    blurb: 'Three full width drawers',
    sides: [{ name: 'Front', cols: 12, shelves: [1, 2, 3].map((n) => ({
      name: `Drawer ${n}`, height: 1, fill: { kind: 'drawer' as const, count: 1, label: `Drawer ${n}` },
    })) }],
  },
  blank: {
    label: 'Blank',
    blurb: 'One empty wall, set it up yourself',
    sides: [{ name: 'Back', cols: 12, shelves: [] }],
  },
}

export type PlannedContainer = { label: string; kind: ContainerKind; start: number; span: number }

/**
 * The containers a template shelf creates. With several of them on one shelf
 * they are numbered ("Upper door 1", "Upper door 2"); on a closet with several
 * sides the side name goes first ("Left rod") so labels stay unique.
 */
export function plannedContainers(shelf: TemplateShelf, side: TemplateSide, sideCount: number): PlannedContainer[] {
  if (!shelf.fill) return []
  const base = sideCount > 1 ? `${side.name} ${shelf.fill.label.toLowerCase()}` : shelf.fill.label
  return evenSpans(side.cols, shelf.fill.count).map((s, i, all) => ({
    label: all.length > 1 ? `${base} ${i + 1}` : base,
    kind: shelf.fill!.kind,
    start: s.start,
    span: s.span,
  }))
}
