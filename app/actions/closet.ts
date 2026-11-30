'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { supabaseServer } from '@/lib/db/server'
import { dispatchDrain } from '@/lib/sync/dispatch'
import { CLOSET_TEMPLATE_IDS, evenSpans } from '@/lib/closet/sides'
import { applyTemplate, itemsOn } from '@/lib/closet/server'
import { CONTAINER_KINDS, MAX_SIDES } from '@/lib/types'
import type { ActionResult } from './items'

/**
 * Closet layout: sides (walls), shelves, and templates that set both up in one
 * go. Containers themselves are in ./containers.
 *
 * RLS scopes every row through zone_is_visible, so nothing here filters by
 * household by hand.
 */

function revalidateZone(zoneId: string) {
  revalidatePath(`/zone/${zoneId}`)
  revalidatePath(`/setup/zone/${zoneId}`)
}

const fail = (error: { message: string } | string): { ok: false; error: string } =>
  ({ ok: false, error: typeof error === 'string' ? error : error.message })

/* -------------------------------------------------------------------------- */
/* Templates                                                                   */
/* -------------------------------------------------------------------------- */

const ApplyTemplate = z.object({ zoneId: z.uuid(), template: z.enum(CLOSET_TEMPLATE_IDS) })

/** Set up an empty closet from a template, from the closet editor. */
export async function setUpCloset(input: unknown): Promise<ActionResult> {
  const parsed = ApplyTemplate.safeParse(input)
  if (!parsed.success) return fail('Pick a closet type')
  const supabase = await supabaseServer()
  const result = await applyTemplate(supabase, parsed.data.zoneId, parsed.data.template)
  if (result.ok) revalidateZone(parsed.data.zoneId)
  return result
}

/* -------------------------------------------------------------------------- */
/* Sides                                                                       */
/* -------------------------------------------------------------------------- */

const SideName = z.string().trim().min(1, 'Name the wall').max(40)
const GridCols = z.coerce.number().int().min(1, 'At least 1 column').max(48, 'At most 48 columns')

const AddSide = z.object({
  zoneId: z.uuid(),
  where: z.enum(['left', 'right']),
  name: SideName.optional(),
})

/**
 * Add a wall to the left or right of the existing ones. This is how a
 * reach-in becomes a walk-in. The new wall copies its neighbour's column
 * count, which is usually right for a closet's two side walls.
 */
export async function addSide(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = AddSide.safeParse(input)
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Invalid wall')
  const { zoneId, where } = parsed.data

  const supabase = await supabaseServer()
  const { data: sides, error: readError } = await supabase
    .from('zone_sides').select('name, position, grid_cols').eq('zone_id', zoneId).order('position')
  if (readError) return fail(readError)
  const list = sides ?? []
  if (list.length >= MAX_SIDES) return fail(`A closet can have at most ${MAX_SIDES} walls`)

  const neighbour = where === 'left' ? list[0] : list[list.length - 1]
  const position = neighbour
    ? (neighbour.position as number) + (where === 'left' ? -1 : 1)
    : 0

  const taken = new Set(list.map((s) => (s.name as string).toLowerCase()))
  const side = where === 'left' ? 'Left' : 'Right'
  // With left, back and right already there, the wall being added is the one
  // with the door in it.
  const base = parsed.data.name
    ?? (taken.has(side.toLowerCase()) && !taken.has('front') ? 'Front' : side)
  let name = base
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} ${n}`

  const { data, error } = await supabase.from('zone_sides')
    .insert({ zone_id: zoneId, name, position, grid_cols: (neighbour?.grid_cols as number) ?? 12 })
    .select('id').single()
  if (error) return fail(error)

  revalidateZone(zoneId)
  return { ok: true, data: { id: data.id as string } }
}

const UpdateSide = z.object({
  id: z.uuid(),
  zoneId: z.uuid(),
  name: SideName.optional(),
  gridCols: GridCols.optional(),
})

/** Rename a wall or change how many columns wide its grid is. */
export async function updateSide(input: unknown): Promise<ActionResult> {
  const parsed = UpdateSide.safeParse(input)
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Invalid wall')
  const { id, zoneId, name, gridCols } = parsed.data

  const supabase = await supabaseServer()

  if (gridCols !== undefined) {
    // Narrowing the grid must not leave a container hanging off the end.
    const { data: shelves } = await supabase
      .from('shelves').select('containers ( col_start, col_span )').eq('side_id', id)
    const widest = (shelves ?? [])
      .flatMap((s) => (s.containers ?? []) as { col_start: number; col_span: number }[])
      .reduce((m, c) => Math.max(m, c.col_start + c.col_span), 0)
    if (widest > gridCols) {
      return fail(`A container reaches column ${widest}. Move or shrink it before going below ${widest} columns.`)
    }
  }

  const patch: Record<string, unknown> = {}
  if (name !== undefined) patch.name = name
  if (gridCols !== undefined) patch.grid_cols = gridCols
  if (Object.keys(patch).length === 0) return { ok: true, data: undefined }

  const { error } = await supabase.from('zone_sides').update(patch).eq('id', id)
  if (error) return fail(error)

  // The side name is part of the shelf name Notion shows for each container.
  if (name !== undefined) dispatchDrain()
  revalidateZone(zoneId)
  return { ok: true, data: undefined }
}

/**
 * Remove a wall with its shelves and containers. Refused while anything is
 * stored on it, because deleting the containers would leave those items with
 * no location, and refused for the last wall, because a closet needs one.
 */
export async function removeSide(input: unknown): Promise<ActionResult> {
  const parsed = z.object({ id: z.uuid(), zoneId: z.uuid() }).safeParse(input)
  if (!parsed.success) return fail('Invalid wall')
  const { id, zoneId } = parsed.data

  const supabase = await supabaseServer()
  const { count: sides } = await supabase
    .from('zone_sides').select('id', { count: 'exact', head: true }).eq('zone_id', zoneId)
  if ((sides ?? 0) <= 1) return fail('A closet needs at least one wall')

  const items = await itemsOn(supabase, { sideId: id })
  if (items > 0) return fail(`Move the ${items} ${items === 1 ? 'item' : 'items'} on this wall out first.`)

  const { error } = await supabase.from('zone_sides').delete().eq('id', id)
  if (error) return fail(error)

  dispatchDrain()
  revalidateZone(zoneId)
  return { ok: true, data: undefined }
}

/* -------------------------------------------------------------------------- */
/* Shelves                                                                     */
/* -------------------------------------------------------------------------- */

const UpdateShelf = z.object({
  id: z.uuid(),
  zoneId: z.uuid(),
  name: z.string().trim().min(1, 'Name the shelf').max(80).optional(),
  heightUnits: z.coerce.number().int().min(1).max(4).optional(),
})

/** Rename a shelf, or make its row taller or shorter (1 to 4 units). */
export async function updateShelf(input: unknown): Promise<ActionResult> {
  const parsed = UpdateShelf.safeParse(input)
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Invalid shelf')
  const { id, zoneId, name, heightUnits } = parsed.data

  const patch: Record<string, unknown> = {}
  if (name !== undefined) patch.name = name
  if (heightUnits !== undefined) patch.height_units = heightUnits
  if (Object.keys(patch).length === 0) return { ok: true, data: undefined }

  const supabase = await supabaseServer()
  const { error } = await supabase.from('shelves').update(patch).eq('id', id)
  if (error) return fail(error)

  if (name !== undefined) dispatchDrain()
  revalidateZone(zoneId)
  return { ok: true, data: undefined }
}

const ReorderShelves = z.object({
  zoneId: z.uuid(),
  sideId: z.uuid(),
  ids: z.array(z.uuid()).min(1).max(100),
})

/** Put one wall's shelves in a new top to bottom order. */
export async function reorderShelves(input: unknown): Promise<ActionResult> {
  const parsed = ReorderShelves.safeParse(input)
  if (!parsed.success) return fail('Invalid shelf order')

  const supabase = await supabaseServer()
  const { error } = await supabase.rpc('set_shelf_order', {
    p_side: parsed.data.sideId,
    p_ids: parsed.data.ids,
  })
  if (error) return fail(error)

  revalidateZone(parsed.data.zoneId)
  return { ok: true, data: undefined }
}

const FillShelf = z.object({
  zoneId: z.uuid(),
  shelfId: z.uuid(),
  kind: z.enum(CONTAINER_KINDS).default('bin'),
  // One label per container, worked out by the editor with nextLabel().
  labels: z.array(z.string().trim().min(1).max(80)).min(1).max(48),
})

/**
 * Fill an empty shelf with containers split evenly across its width: the
 * fastest way to set up a row of identical bins.
 */
export async function fillShelf(input: unknown): Promise<ActionResult> {
  const parsed = FillShelf.safeParse(input)
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Invalid request')
  const { zoneId, shelfId, kind, labels } = parsed.data

  const supabase = await supabaseServer()
  const { data: shelf, error: readError } = await supabase
    .from('shelves')
    .select('id, zone_sides!shelves_side_fk ( grid_cols ), containers ( id )')
    .eq('id', shelfId)
    .maybeSingle()
  if (readError) return fail(readError)
  if (!shelf) return fail('Shelf not found')
  if ((shelf.containers ?? []).length > 0) return fail('That shelf already has containers on it')

  const side = shelf.zone_sides as unknown as { grid_cols: number } | null
  const cols = side?.grid_cols ?? 12
  if (labels.length > cols) return fail(`That shelf is only ${cols} columns wide`)

  const rows = evenSpans(cols, labels.length).map((s, i) => ({
    shelf_id: shelfId, label: labels[i], kind, col_start: s.start, col_span: s.span, sort_order: i,
  }))
  const { error } = await supabase.from('containers').insert(rows)
  if (error) return fail(error)

  dispatchDrain()
  revalidateZone(zoneId)
  return { ok: true, data: undefined }
}
