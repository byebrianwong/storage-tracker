'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ElevationCanvas } from '@/components/elevation/ElevationCanvas'
import { ZoneZoom } from '@/components/elevation/ZoneZoom'
import { SidePicker } from '@/components/elevation/SidePicker'
import { orderedSides, shelfDisplayName, sideOfContainer, sideView } from '@/lib/closet/sides'
import {
  ContainerPanel, type ContainerPanelHandle, type ItemMove, type PanelItem,
} from '@/components/items/ContainerPanel'
import { DragGhost } from '@/components/items/DragGhost'
import { useItemDrag } from '@/components/items/useItemDrag'
import { supabaseBrowser } from '@/lib/db/browser'
import { DB_SCHEMA } from '@/lib/db/constants'
import type { MoveTarget, ZoneWithLayout } from '@/lib/types'

type Props = {
  zone: ZoneWithLayout
  /** Every box in the house, this zone's included. */
  moveTargets: MoveTarget[]
  initialSelectedId: string | null
  initialItems: PanelItem[]
}

/** Long enough for the panel to slide out before it is taken off the page. */
const PANEL_EXIT_MS = 160

export function ZoneView({ zone, moveTargets, initialSelectedId, initialItems }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams()

  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId)
  const sides = orderedSides(zone)
  // Open on the wall holding the deep linked container, else the first wall.
  const [sideId, setSideId] = useState<string>(
    () => (initialSelectedId && sideOfContainer(zone, initialSelectedId)) || sides[0].id,
  )
  const [items, setItems] = useState<PanelItem[]>(initialItems)
  const [loading, setLoading] = useState(false)
  /*
    An unmount cannot be animated, so closing is a state of its own: the panel
    keeps rendering with the exit class for as long as that animation lasts,
    then goes. Nothing else in the view waits on it.
  */
  const [closing, setClosing] = useState<string | null>(null)

  /*
    Item counts changed by moves the server has not confirmed yet, by
    container id. The box counts come from the server with the zone, so these
    are thrown away whenever a fresh zone arrives, which already includes them.
  */
  const [countDelta, setCountDelta] = useState<Record<string, number>>({})
  const [lastZone, setLastZone] = useState(zone)
  if (zone !== lastZone) {
    setLastZone(zone)
    setCountDelta({})
  }
  const shownZone = Object.keys(countDelta).length === 0 ? zone : {
    ...zone,
    shelves: zone.shelves.map((s) => ({
      ...s,
      containers: s.containers.map((c) => ({
        ...c, item_count: Math.max(0, c.item_count + (countDelta[c.id] ?? 0)),
      })),
    })),
  }

  const panel = useRef<ContainerPanelHandle>(null)
  // A drop hands the move to the panel, which owns the list, the animation,
  // the server call and the undo.
  const drag = useItemDrag({ onDrop: (item, to) => panel.current?.moveOut(item.id, to) })

  // Plain derivation, not useMemo: the compiler memoizes this better than the
  // hand written version, which it had to skip.
  const shown = selectedId ?? closing
  const selected = zone.shelves
    .flatMap((shelf) => shelf.containers.map((c) => ({ container: c, shelfName: shelfDisplayName(zone, shelf) })))
    .find((entry) => entry.container.id === shown) ?? null

  /**
   * Fetches a container's items. A quiet load (a refresh of the container
   * already open) keeps the current list on screen until the new one arrives,
   * instead of blanking it. An answer for a container that is no longer the
   * open one is dropped.
   */
  const wanted = useRef(initialSelectedId)
  const loadItems = useCallback(async (containerId: string, quiet = false) => {
    if (!quiet) setLoading(true)
    const { data } = await supabaseBrowser()
      .from('items')
      .select('id, name, quantity, category, tags, notes')
      .eq('container_id', containerId)
      .is('deleted_at', null)
      .order('created_at')
    if (wanted.current !== containerId) return
    setItems((data ?? []) as PanelItem[])
    setLoading(false)
  }, [])

  /** Keeps the open box and the counts in step with a move, before the server answers. */
  function applyMove({ item, from, to }: ItemMove) {
    setCountDelta((d) => ({ ...d, [from]: (d[from] ?? 0) - 1, [to]: (d[to] ?? 0) + 1 }))
    setItems((prev) => {
      if (from === selectedId) return prev.filter((i) => i.id !== item.id)
      if (to === selectedId && !prev.some((i) => i.id === item.id)) return [...prev, item]
      return prev
    })
  }

  function select(containerId: string) {
    setClosing(null)
    setSelectedId(containerId)
    wanted.current = containerId
    void loadItems(containerId)
    // Keep the URL shareable and back-button friendly.
    const next = new URLSearchParams(search.toString())
    next.set('container', containerId)
    router.replace(`${pathname}?${next}`, { scroll: false })
  }

  function close() {
    setClosing(selectedId)
    setSelectedId(null)
    wanted.current = null
    const next = new URLSearchParams(search.toString())
    next.delete('container')
    router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false })
  }

  // Clears the panel once its exit animation has played out.
  useEffect(() => {
    if (!closing) return
    const timer = setTimeout(() => { setClosing(null); setItems([]) }, PANEL_EXIT_MS)
    return () => clearTimeout(timer)
  }, [closing])

  // Section 2: Realtime on items and containers, so a Notion sync write shows up
  // without the user refreshing.
  useEffect(() => {
    const supabase = supabaseBrowser()
    const channel = supabase
      .channel(`zone-${zone.id}`)
      .on('postgres_changes', { event: '*', schema: DB_SCHEMA, table: 'items' }, () => {
        if (selectedId) void loadItems(selectedId, true)
        router.refresh()
      })
      .on('postgres_changes', { event: '*', schema: DB_SCHEMA, table: 'containers' }, () => {
        router.refresh()
      })
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [zone.id, selectedId, loadItems, router])

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">
        {sides.length > 1 && (
          <SidePicker
            sides={sides}
            activeId={sideId}
            onChange={setSideId}
            counts={Object.fromEntries(sides.map((side) => [
              side.id,
              sideView(shownZone, side.id).shelves
                .reduce((n, s) => n + s.containers.reduce((m, c) => m + c.item_count, 0), 0),
            ]))}
            label={`Walls of ${zone.name}`}
          />
        )}
        {/* The far end of the zoom out of the floor plan. */}
        <ZoneZoom zoneId={zone.id}>
          {/* Keyed by wall, so switching walls replays the shelves filling in. */}
          <div className="zone-arrive" key={sideId}>
            <ElevationCanvas
              zone={sideView(shownZone, sideId)}
              selectedContainerId={selectedId}
              openItems={items}
              openPending={loading}
              onSelect={select}
              drag={drag}
            />
          </div>
        </ZoneZoom>
      </div>

      {/* Section 9.2: bottom sheet on mobile, right rail on desktop. */}
      {selected && (
        <div
          className={`${closing ? 'panel-out' : 'panel-in'} item-sheet fixed inset-x-0 bottom-0 z-40 max-h-[70dvh] overflow-auto p-3 lg:static lg:z-auto lg:max-h-none lg:p-0`}
          data-dragging={Boolean(drag.active)}
        >
          <ContainerPanel
            ref={panel}
            key={selected.container.id}
            containerId={selected.container.id}
            containerLabel={selected.container.label}
            zoneId={zone.id}
            zoneName={zone.name}
            shelfName={selected.shelfName}
            items={loading ? [] : items}
            moveTargets={moveTargets.filter((t) => t.id !== selected.container.id)}
            onClose={close}
            drag={drag}
            onMove={applyMove}
            onChanged={() => void loadItems(selected.container.id, true)}
          />
        </div>
      )}

      <DragGhost drag={drag} />
    </div>
  )
}
