import 'server-only'
import type { supabaseServer } from '@/lib/db/server'
import { dispatchDrain } from '@/lib/sync/dispatch'
import { CLOSET_TEMPLATES, plannedContainers, type ClosetTemplateId } from '@/lib/closet/sides'
import type { ActionResult } from '@/app/actions/items'

/**
 * Server side closet helpers shared by the zone and closet actions. Kept out
 * of the 'use server' files on purpose: every export of those becomes an
 * endpoint the browser can call, and these take a database client.
 */

export type Supabase = Awaited<ReturnType<typeof supabaseServer>>

const fail = (error: { message: string } | string): { ok: false; error: string } =>
  ({ ok: false, error: typeof error === 'string' ? error : error.message })

/**
 * Lay a template onto a zone that has no shelves yet.
 *
 * The zone already has one side ("Back"), made by the zones_default_side
 * trigger. The template's first side reuses it; the rest are added after it.
 * Then all shelves go in with one insert, and all containers with another.
 */
export async function applyTemplate(
  supabase: Supabase,
  zoneId: string,
  templateId: ClosetTemplateId,
): Promise<ActionResult> {
  const template = CLOSET_TEMPLATES[templateId]

  const { data: existing, error: readError } = await supabase
    .from('zone_sides').select('id, position').eq('zone_id', zoneId).order('position')
  if (readError) return fail(readError)

  const { count: shelfCount } = await supabase
    .from('shelves').select('id', { count: 'exact', head: true }).eq('zone_id', zoneId)
  if ((shelfCount ?? 0) > 0) return fail('This closet already has shelves')

  const sideIds: string[] = []
  for (const [i, side] of template.sides.entries()) {
    const reuse = i === 0 ? existing?.[0] : undefined
    if (reuse) {
      const { error } = await supabase.from('zone_sides')
        .update({ name: side.name, grid_cols: side.cols, position: 0 }).eq('id', reuse.id)
      if (error) return fail(error)
      sideIds.push(reuse.id as string)
    } else {
      const { data, error } = await supabase.from('zone_sides')
        .insert({ zone_id: zoneId, name: side.name, grid_cols: side.cols, position: i })
        .select('id').single()
      if (error) return fail(error)
      sideIds.push(data.id as string)
    }
  }

  const shelfRows = template.sides.flatMap((side, si) =>
    side.shelves.map((shelf) => ({ side: si, shelf })))
  if (shelfRows.length === 0) return { ok: true, data: undefined }

  const { data: shelves, error: shelfError } = await supabase.from('shelves')
    .insert(shelfRows.map(({ side, shelf }, row) => ({
      zone_id: zoneId,
      side_id: sideIds[side],
      name: shelf.name,
      row_index: row,
      height_units: shelf.height,
    })))
    .select('id, row_index')
  if (shelfError) return fail(shelfError)

  const idByRow = new Map((shelves ?? []).map((s) => [s.row_index as number, s.id as string]))
  const containers = shelfRows.flatMap(({ side, shelf }, row) =>
    plannedContainers(shelf, template.sides[side], template.sides.length).map((c, i) => ({
      shelf_id: idByRow.get(row),
      label: c.label,
      kind: c.kind,
      col_start: c.start,
      col_span: c.span,
      sort_order: i,
    })))

  if (containers.length > 0) {
    const { error } = await supabase.from('containers').insert(containers)
    if (error) return fail(error)
    dispatchDrain()
  }
  return { ok: true, data: undefined }
}


/**
 * Refuses a delete while items are stored in what is about to go.
 *
 * Deleting a shelf, a wall or a whole storage area deletes its containers too.
 * The items are not deleted: the database clears their container, which leaves
 * them with no location. Returns null when it is fine to go ahead.
 *
 * A read that fails also refuses. Treating it as "no items" would let the
 * delete through exactly when we could not check.
 */
export async function refuseIfItems(
  supabase: Supabase,
  where: { zoneId: string } | { sideId: string } | { shelfId: string },
  place: string,
): Promise<{ ok: false; error: string } | null> {
  const [column, id] =
    'zoneId' in where ? ['containers.shelves.zone_id', where.zoneId]
      : 'sideId' in where ? ['containers.shelves.side_id', where.sideId]
        : ['containers.shelf_id', where.shelfId]

  const { count, error } = await supabase.from('items')
    .select('id, containers!inner ( shelf_id, shelves!inner ( zone_id, side_id ) )', { count: 'exact', head: true })
    .eq(column, id)
    .is('deleted_at', null)

  if (error || count === null) {
    return fail(`Could not check for items ${place}, so nothing was deleted. Try again.`)
  }
  if (count === 0) return null
  return fail(`Move the ${count} ${count === 1 ? 'item' : 'items'} ${place} out first.`)
}

