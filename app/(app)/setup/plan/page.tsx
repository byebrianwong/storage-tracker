import Link from 'next/link'
import { redirect } from 'next/navigation'
import { currentHouseholdId, supabaseServer } from '@/lib/db/server'
import { currentFloor, floorPlan, planSignedUrl } from '@/lib/queries'
import { PolygonSchema } from '@/lib/types'
import { PlanEditor, type EditorZone } from '@/components/plan/PlanEditor'
import { PlanSettings } from './PlanSettings'

/** The plan is a signed URL with a one hour expiry, so never prerender this. */
export const dynamic = 'force-dynamic'

/**
 * Zones as the editor needs them.
 *
 * `zonesForPlan` is shaped for the plan view: it counts items and drops
 * `room_label`, both of which are wrong here. The editor wants the raw fields
 * of the inline form and nothing else. RLS scopes the read to the household.
 */
async function editorZones(floorId: string): Promise<EditorZone[]> {
  const supabase = await supabaseServer()
  const { data, error } = await supabase
    .from('zones')
    .select('id, name, code, room_label, polygon')
    .eq('floor_id', floorId)
    .order('sort_order')

  if (error) throw error

  return (data ?? []).flatMap((z) => {
    const parsed = PolygonSchema.safeParse(z.polygon)
    // A malformed polygon is not editable and would poison every drag, so it is
    // left out rather than guessed at. The row itself is untouched.
    if (!parsed.success) return []
    return [{
      id: z.id as string,
      name: z.name as string,
      code: (z.code as string | null) ?? null,
      roomLabel: (z.room_label as string | null) ?? null,
      polygon: parsed.data,
    }]
  })
}

/**
 * Section 5.1 and 5.3, extended: draw the plan (walls, rooms, doors,
 * windows, names) with or without an uploaded image, and mark the storage.
 */
export default async function SetupPlanPage() {
  const householdId = await currentHouseholdId()
  if (!householdId) redirect('/login')

  const floor = await currentFloor(householdId)
  if (!floor) {
    return (
      <div className="surface p-8 text-center">
        <p className="muted text-sm">No home set up yet. Sign out and back in to bootstrap one.</p>
      </div>
    )
  }

  const plan = floorPlan(floor)
  const planUrl = await planSignedUrl(floor.plan_path as string | null)
  const zones = await editorZones(plan.id)

  return (
    <>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Setup</p>
          <h1 className="zonename">{plan.name}</h1>
        </div>
        <Link className="mono muted text-[11px] no-underline" href="/plan">
          Done, back to the plan
        </Link>
      </div>

      <PlanSettings
        // Remount when the size changes, so the inputs show the stored values.
        key={`${plan.frame.widthFt}x${plan.frame.depthFt}:${plan.hasImage}`}
        floorId={plan.id}
        frame={plan.frame}
      />

      <PlanEditor
        // The editor seeds its drawing once. A resize or a new image moves
        // every stored point on the server, so start it over from the new copy.
        key={`${plan.frame.widthFt}x${plan.frame.depthFt}:${plan.hasImage}:${floor.plan_path ?? ''}`}
        floorId={plan.id}
        planUrl={planUrl}
        frame={plan.frame}
        drawing={plan.drawing}
        zones={zones}
      />
    </>
  )
}
