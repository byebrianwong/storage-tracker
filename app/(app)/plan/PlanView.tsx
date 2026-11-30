'use client'

import { useState } from 'react'
import { flushSync } from 'react-dom'
import { useRouter } from 'next/navigation'
import { PlanCanvas, type PlanZone } from '@/components/plan/PlanCanvas'

type Props = {
  planUrl: string | null
  planWidth: number
  planHeight: number
  zones: PlanZone[]
}

/** Section 9.1: tapping a zone navigates to the elevation view. */
export function PlanView({ planUrl, planWidth, planHeight, zones }: Props) {
  const router = useRouter()
  /*
    The elevation needs a server round trip, so between the tap and the new
    screen there is dead time. Marking the zone as opening lights it up and
    steps its neighbours back right away, which acknowledges the tap.

    It also puts the invisible overlay on that zone's rectangle, which is the
    shape the elevation grows out of on the next screen. See ZoneZoom.
  */
  const [opening, setOpening] = useState<string | null>(null)

  return (
    <PlanCanvas
      planUrl={planUrl}
      planWidth={planWidth}
      planHeight={planHeight}
      zones={zones}
      openingZoneId={opening}
      onSelect={(zoneId) => {
        // Must be on the page before the navigation starts: that is when the
        // browser takes the picture it animates away from.
        flushSync(() => setOpening(zoneId))
        router.push(`/zone/${zoneId}`)
      }}
    />
  )
}
