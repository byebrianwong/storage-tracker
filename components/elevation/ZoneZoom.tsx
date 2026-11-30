'use client'

import { ViewTransition } from 'react'

/**
 * Half of a shared element pair: the elevation end of "tap a closet and it
 * opens up".
 *
 * The other half is the invisible overlay PlanCanvas puts on the tapped zone's
 * bounding box. Both carry the name `zone-<id>`, so when one unmounts and the
 * other mounts React hands them to the browser as the same object and the
 * browser animates between their two rectangles. The small closet on the plan
 * grows into the full straight-on view.
 *
 * It works the same whether the change is a route navigation (the real app) or
 * a state change inside one page (the demo), because both are React
 * Transitions. That is why it is not a hand written animation.
 *
 * Only one element may hold a given name at a time, so whoever renders the
 * overlay has to drop it in the same update that mounts this. Two live
 * elements sharing a name makes React warn and the browser skip the animation.
 *
 * A zone with no counterpart — arriving from a search result or a cold load —
 * gets no animation, which is what `enter` and `exit` of "none" say.
 */
export function ZoneZoom({ zoneId, children }: { zoneId: string; children: React.ReactNode }) {
  return (
    <ViewTransition
      name={`zone-${zoneId}`}
      share="zone-zoom"
      enter="none"
      exit="none"
      default="none"
    >
      {children}
    </ViewTransition>
  )
}
