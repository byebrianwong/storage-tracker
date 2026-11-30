'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { supabaseServer } from '@/lib/db/server'
import { PLANS_BUCKET } from '@/lib/db/constants'
import { MAX_LABELS, MAX_WALLS, StoredLabelSchema, StoredWallSchema } from '@/lib/plan/drawing'
import type { ActionResult } from './items'

/**
 * The floor itself: its drawing (walls, doors, windows, room names), its real
 * size, and whether it has an image underneath.
 *
 * RLS scopes every floor to the caller's household through home_is_visible,
 * so these do not filter by household by hand.
 */

function revalidatePlan() {
  revalidatePath('/plan')
  revalidatePath('/setup/plan')
}

const SaveDrawing = z.object({
  floorId: z.uuid(),
  walls: z.array(StoredWallSchema).max(MAX_WALLS, 'That is more walls than one floor can hold'),
  labels: z.array(StoredLabelSchema).max(MAX_LABELS, 'That is more room names than one floor can hold'),
})

/**
 * Replace the floor's whole drawing.
 *
 * The editor saves the full list after each change, a moment after the user
 * stops. A drawing is a few hundred lines at most, so sending all of it is
 * simpler than diffing, and it means undo is just "save the previous list".
 */
export async function saveFloorDrawing(input: unknown): Promise<ActionResult> {
  const parsed = SaveDrawing.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'That drawing could not be saved' }
  }
  const { floorId, walls, labels } = parsed.data

  const supabase = await supabaseServer()
  const { data, error } = await supabase
    .from('floors')
    .update({ walls, labels })
    .eq('id', floorId)
    .select('id')
  if (error) return { ok: false, error: error.message }
  if (!data?.length) return { ok: false, error: 'Floor not found' }

  revalidatePlan()
  return { ok: true, data: undefined }
}

const Feet = z.coerce.number().positive('Size must be more than 0 ft').max(500, 'Size must be 500 ft or less')

const Resize = z.object({ floorId: z.uuid(), widthFt: Feet, depthFt: Feet })

/**
 * Change the plan's real size. On a drawn plan everything already drawn keeps
 * its distance in feet from the top left corner; see resize_floor() in the
 * migration for why that needs rescaling and why it runs in the database.
 */
export async function resizeFloor(input: unknown): Promise<ActionResult> {
  const parsed = Resize.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid size' }

  const supabase = await supabaseServer()
  const { error } = await supabase.rpc('resize_floor', {
    p_floor: parsed.data.floorId,
    p_width: parsed.data.widthFt,
    p_depth: parsed.data.depthFt,
  })
  if (error) return { ok: false, error: error.message }

  revalidatePlan()
  return { ok: true, data: undefined }
}

/**
 * Take the uploaded image away and keep the drawing.
 *
 * The image set the plan's shape. To keep every wall and closet exactly where
 * it is, the drawn plan takes the same shape: the depth is set from the width
 * and the image's proportions.
 */
export async function removePlanImage(input: unknown): Promise<ActionResult> {
  const parsed = z.object({ floorId: z.uuid() }).safeParse(input)
  if (!parsed.success) return { ok: false, error: 'Invalid floor' }

  const supabase = await supabaseServer()
  const { data: floor, error: readError } = await supabase
    .from('floors')
    .select('plan_path, plan_width, plan_height, width_ft')
    .eq('id', parsed.data.floorId)
    .maybeSingle()
  if (readError) return { ok: false, error: readError.message }
  if (!floor) return { ok: false, error: 'Floor not found' }

  const width = floor.width_ft == null ? 40 : Number(floor.width_ft)
  const pw = floor.plan_width as number | null
  const ph = floor.plan_height as number | null
  const depth = pw && ph ? Math.min(500, Math.max(1, Math.round((width * ph / pw) * 100) / 100)) : 30

  const { error } = await supabase
    .from('floors')
    .update({ plan_path: null, plan_width: null, plan_height: null, width_ft: width, depth_ft: depth })
    .eq('id', parsed.data.floorId)
  if (error) return { ok: false, error: error.message }

  // The row no longer points at the object, so a failed delete only leaves an
  // orphan in storage; it does not break anything the user sees.
  const path = floor.plan_path as string | null
  if (path) await supabase.storage.from(PLANS_BUCKET).remove([path])

  revalidatePlan()
  return { ok: true, data: undefined }
}
