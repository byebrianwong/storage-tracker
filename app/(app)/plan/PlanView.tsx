'use client'

import { useState } from 'react'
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
    steps its neighbours back right away, which is both the acknowledgement of
    the tap and the first half of the zoom.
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
        setOpening(zoneId)
        router.push(`/zone/${zoneId}`)
      }}
    />
  )
}
