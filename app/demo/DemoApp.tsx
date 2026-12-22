'use client'

import { startTransition, useMemo, useRef, useState, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import Link from 'next/link'
import { PlanCanvas } from '@/components/plan/PlanCanvas'
import { ElevationCanvas } from '@/components/elevation/ElevationCanvas'
import { ZoneZoom } from '@/components/elevation/ZoneZoom'
import { SidePicker } from '@/components/elevation/SidePicker'
import { ContainerPanel, type ContainerPanelHandle } from '@/components/items/ContainerPanel'
import { DragGhost } from '@/components/items/DragGhost'
import { ItemIcon } from '@/components/items/ItemIcon'
import { ItemActionsProvider, type ItemActions } from '@/components/items/actions'
import { useItemDrag } from '@/components/items/useItemDrag'
import { SKINS, type SkinId } from '@/lib/theme/tags'
import { moveTargetsOf, orderedSides, shelfDisplayName, sideOfContainer, sideView } from '@/lib/closet/sides'
import {
  DEMO_ZONES, DEMO_ITEMS, DEMO_PLAN_ZONES, DEMO_INDEX, DEMO_TOTAL_ITEMS,
  DEMO_DRAWING, DEMO_FRAME, type DemoItem,
} from '@/lib/demo/sample'

const DEMO_MOVE_TARGETS = moveTargetsOf(DEMO_ZONES)

/**
 * The whole app, running on fixed sample data with no database and no account.
 *
 * Deliberately the real PlanCanvas and ElevationCanvas rather than screenshots,
 * so what a visitor pokes at is genuinely the app. Edits live in React state and
 * disappear on reload, which the banner says plainly.
 *
 * Opening a zone is a two step update here, see openZone below. In the real app
 * the same thing is a route navigation, which already is a React Transition;
 * the demo has to ask for one, or the closet does not zoom open.
 */
export function DemoApp() {
  const [skin, setSkin] = useState<SkinId>('a')
  const [zoneId, setZoneId] = useState<string | null>(null)
  /** The zone whose rectangle the elevation is about to grow out of. */
  const [opening, setOpening] = useState<string | null>(null)
  const [containerId, setContainerId] = useState<string | null>(null)
  /** Which wall of a closet with several walls is showing. Null is the first. */
  const [sideId, setSideId] = useState<string | null>(null)
  const [items, setItems] = useState<Record<string, DemoItem[]>>(DEMO_ITEMS)
  const [query, setQuery] = useState('')

  /*
    The panel's writes, done to local state instead of the database. The panel
    is the same component the app uses; only these five functions differ.
  */
  const demoActions = useMemo<ItemActions>(() => {
    const ok = <T,>(data: T) => Promise.resolve({ ok: true as const, data })
    /** Takes an item out of whichever container has it. */
    const pluck = (all: Record<string, DemoItem[]>, id: string) => {
      let found: DemoItem | null = null
      const rest = Object.fromEntries(Object.entries(all).map(([cid, list]) => [cid, list.filter((i) => {
        if (i.id !== id) return true
        found = i
        return false
      })]))
      return { rest, found: found as DemoItem | null }
    }
    return {
      addItem(input) {
        const { containerId, name } = input as { containerId: string; name: string }
        const id = `new-${Math.random().toString(36).slice(2)}`
        setItems((prev) => ({
          ...prev, [containerId]: [...(prev[containerId] ?? []), { id, name: name.trim(), quantity: 1 }],
        }))
        return ok({ id })
      },
      deleteItem(input) {
        const { id } = input as { id: string }
        setItems((prev) => pluck(prev, id).rest)
        return ok(undefined)
      },
      moveItem(input) {
        const { id, containerId } = input as { id: string; containerId: string }
        setItems((prev) => {
          const { rest, found } = pluck(prev, id)
          return found ? { ...rest, [containerId]: [...(rest[containerId] ?? []), found] } : prev
        })
        return ok(undefined)
      },
      updateItem(input) {
        const { id, ...details } = input as { id: string } & Omit<DemoItem, 'id'>
        setItems((prev) => Object.fromEntries(Object.entries(prev).map(([cid, list]) => [
          cid, list.map((i) => (i.id === id ? { ...i, ...details } : i)),
        ])))
        return ok(undefined)
      },
      moveContents(input) {
        const { from, to } = input as { from: string; to: string }
        const moved = items[from]?.length ?? 0
        setItems((prev) => ({ ...prev, [from]: [], [to]: [...(prev[to] ?? []), ...(prev[from] ?? [])] }))
        return ok({ moved })
      },
    }
  }, [items])

  const panel = useRef<ContainerPanelHandle>(null)
  const drag = useItemDrag({ onDrop: (item, to) => panel.current?.moveOut(item.id, to) })

  const zone = DEMO_ZONES.find((z) => z.id === zoneId) ?? null

  const hits = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return null
    return DEMO_INDEX.filter(
      (row) => row.item.name.toLowerCase().includes(term) ||
        row.tag.toLowerCase().includes(term) ||
        row.zoneName.toLowerCase().includes(term) ||
        row.containerLabel.toLowerCase().includes(term),
    ).slice(0, 8)
  }, [query])

  const highlighted = useMemo(() => {
    if (!hits) return undefined
    return new Set(hits.flatMap((h) => [h.zoneId, h.containerId]))
  }, [hits])

  // Counts must reflect demo edits, so recompute rather than use the static ones.
  const planZones = useMemo(() => DEMO_PLAN_ZONES.map((z) => {
    const source = DEMO_ZONES.find((d) => d.id === z.id)
    const count = source
      ? source.shelves.reduce((n, s) =>
        n + s.containers.reduce((m, c) => m + (items[c.id]?.length ?? 0), 0), 0)
      : z.itemCount
    return { ...z, itemCount: count }
  }), [items])

  const zoneWithCounts = useMemo(() => zone && ({
    ...zone,
    shelves: zone.shelves.map((s) => ({
      ...s,
      containers: s.containers.map((c) => ({ ...c, item_count: items[c.id]?.length ?? 0 })),
    })),
  }), [zone, items])

  const sides = zone ? orderedSides(zone) : []
  const activeSide = sides.find((s) => s.id === sideId)?.id ?? sides[0]?.id ?? null

  /** Sides with a search hit on them, so the wall picker can point at them. */
  const hitSides = useMemo(() => {
    if (!zone || !highlighted) return undefined
    return new Set(zone.shelves
      .filter((s) => s.containers.some((c) => highlighted.has(c.id)))
      .map((s) => s.side_id))
  }, [zone, highlighted])

  const selected = zone?.shelves
    .flatMap((s) => s.containers.map((c) => ({ container: c, shelfName: shelfDisplayName(zone, s) })))
    .find((e) => e.container.id === containerId) ?? null

  const total = Object.values(items).reduce((n, list) => n + list.length, 0)

  /*
    Two updates, and they have to happen in this order.

    First, synchronously, put the overlay for this zone on the plan. That is
    the small rectangle the browser will grow from, and it has to be on the
    page before the transition takes its "before" picture — flushSync is what
    guarantees that rather than React batching both updates into one commit.

    Then, in a Transition, swap in the zone and take the overlay away again.
    React pairs the overlay it finds leaving with the elevation it finds
    arriving, because they carry the same name, and hands the browser the two
    rectangles to animate between. Clearing `opening` here is not tidying up:
    a view transition name belongs to one live element at a time, so leaving
    the overlay mounted would collide with the elevation and cancel the
    animation.
  */
  function openZone(id: string, container: string | null) {
    /*
      Already looking at this closet. There is nothing to zoom from, and
      mounting the overlay would put a second element on the name the
      elevation already holds, which makes React error the transition. A
      search hit inside the open zone still has to select its container.
    */
    if (id === zoneId) {
      setContainerId(container)
      // The hit may be on another wall of this closet; show that wall.
      if (zone && container) setSideId(sideOfContainer(zone, container))
      return
    }
    flushSync(() => setOpening(id))
    const target = DEMO_ZONES.find((z) => z.id === id)
    startTransition(() => {
      setZoneId(id)
      setContainerId(container)
      // Open on the wall holding the container a search result points at.
      setSideId(target && container ? sideOfContainer(target, container) : null)
      setOpening(null)
    })
  }

  function openHit(h: (typeof DEMO_INDEX)[number]) {
    setQuery('')
    openZone(h.zoneId, h.containerId)
  }

  return (
    <div data-skin={skin} style={{ background: 'var(--paper)', color: 'var(--ink)', minHeight: '100dvh' }}>
      <div
        className="flex flex-wrap items-center gap-3 px-4 py-3"
        style={{ background: 'var(--bar-bg)', borderBottom: 'var(--rule)' }}
      >
        <span className="brand shrink-0">Where is it</span>
        <span className="mono muted text-[11px]">Demo · nothing is saved</span>
        <Link href="/request-access" className="btn ml-auto shrink-0" style={{ minHeight: 36, fontSize: 12 }}>
          Request access
        </Link>
      </div>

      <main className="mx-auto w-full max-w-6xl px-4 py-4">
        <div className="relative mb-4">
          <label htmlFor="demo-search" className="sr-only">Find an item</label>
          <input
            id="demo-search"
            className="field"
            style={{ fontSize: 13, padding: '8px 12px' }}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find an item, try “sleeping bag” or “camping”"
          />
          {hits && (
            <div
              className="surface search-pop absolute left-0 right-0 top-[calc(100%+6px)] z-40 max-h-72 overflow-auto"
              style={{ boxShadow: 'var(--shadow)' }}
              role="listbox"
            >
              {hits.length === 0 && (
                <p className="muted p-3 text-sm">No match. Try a category like camping or docs.</p>
              )}
              {hits.map((h, i) => (
                <button
                  key={h.item.id}
                  role="option"
                  aria-selected={false}
                  className="search-hit rule block w-full border-0 p-2.5 text-left text-sm last:border-b-0"
                  style={{ '--i': i } as CSSProperties}
                  onClick={() => openHit(h)}
                >
                  <span className="flex items-center gap-2.5">
                    <ItemIcon item={h.item} className="shrink-0" />
                    <span className="min-w-0">
                      {h.item.name}
                      <span className="mono muted mt-0.5 block text-[11px]">
                        {h.zoneName} / {h.shelfName} / {h.containerLabel}
                      </span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <section className="min-w-0">
            <p className="eyebrow mb-1">Floor plan</p>
            <p className="muted mb-2 text-sm">
              {zone ? 'Tap another area to switch.' : 'Tap a storage area to see it straight on.'}
            </p>
            <PlanCanvas
              planUrl={null}
              frame={DEMO_FRAME}
              drawing={DEMO_DRAWING}
              zones={planZones}
              selectedZoneId={zoneId}
              highlightedIds={highlighted}
              openingZoneId={opening}
              onSelect={(id) => openZone(id, null)}
            />
            <p className="mono muted mt-2 text-[10px]">
              {planZones.length} storage areas, {total} items
              {total !== DEMO_TOTAL_ITEMS && ' (edited)'}
            </p>
          </section>

          <section className="min-w-0">
            {zoneWithCounts ? (
              <>
                <p className="eyebrow mb-1">{zoneWithCounts.room_label} / straight on view</p>
                <h2 className="zonename mb-2">{zoneWithCounts.name}</h2>
                {sides.length > 1 && activeSide && (
                  <SidePicker
                    sides={sides}
                    activeId={activeSide}
                    onChange={setSideId}
                    hitIds={hitSides}
                    counts={Object.fromEntries(sides.map((side) => [
                      side.id,
                      sideView(zoneWithCounts, side.id).shelves
                        .reduce((n, s) => n + s.containers.reduce((m, c) => m + c.item_count, 0), 0),
                    ]))}
                    label={`Walls of ${zoneWithCounts.name}`}
                  />
                )}
                {/*
                  Keyed by zone, so switching closets unmounts this one and
                  mounts a new one. Without the key React keeps the same
                  element and only changes its name prop, and a name that
                  changes in place is not an arriving element, so there is
                  nothing for the overlay to pair with and no zoom at all.
                  The real app gets this for free: a route change remounts
                  the whole page.
                */}
                <ZoneZoom key={zoneWithCounts.id} zoneId={zoneWithCounts.id}>
                  {/* Keyed by wall too, so switching walls replays the shelves filling in. */}
                  <div className="zone-arrive" key={activeSide ?? 'all'}>
                    <ElevationCanvas
                      zone={sideView(zoneWithCounts, activeSide)}
                      selectedContainerId={containerId}
                      highlightedIds={highlighted}
                      openItems={containerId ? items[containerId] ?? [] : []}
                      onSelect={setContainerId}
                      drag={drag}
                    />
                  </div>
                </ZoneZoom>

                {selected && (
                  <div className="panel-in mt-3" key={selected.container.id}>
                    <ItemActionsProvider value={demoActions}>
                      <ContainerPanel
                        ref={panel}
                        containerId={selected.container.id}
                        containerLabel={selected.container.label}
                        zoneId={zoneWithCounts.id}
                        zoneName={zoneWithCounts.name}
                        shelfName={selected.shelfName}
                        items={items[selected.container.id] ?? []}
                        moveTargets={DEMO_MOVE_TARGETS.filter((t) => t.id !== selected.container.id)}
                        onClose={() => setContainerId(null)}
                        drag={drag}
                      />
                    </ItemActionsProvider>
                    <p className="muted mt-2 text-xs">
                      Try it — this is the real thing, it just forgets on reload.
                    </p>
                  </div>
                )}
                <DragGhost drag={drag} />
              </>
            ) : (
              <div className="surface enter-fade flex h-full min-h-48 flex-col items-center justify-center p-8 text-center">
                <p className="muted text-sm">
                  Pick a storage area on the plan and it appears here, drawn from the data.
                </p>
              </div>
            )}
          </section>
        </div>

        <div className="mt-8" style={{ borderTop: 'var(--rule)', paddingTop: 16 }}>
          <p className="eyebrow mb-2">Same data, three looks</p>
          <div className="flex flex-wrap items-center gap-2">
            {SKINS.map((s) => (
              <button
                key={s.id}
                className="btn"
                style={{
                  minHeight: 34, padding: '4px 10px', fontSize: 12,
                  ...(s.id === skin
                    ? { background: 'var(--accent)', borderColor: 'var(--accent-line)', color: 'var(--on-accent)' }
                    : {}),
                }}
                aria-pressed={s.id === skin}
                onClick={() => setSkin(s.id)}
              >
                {s.name}
              </button>
            ))}
          </div>
          <p className="muted mt-2 max-w-2xl text-sm">{SKINS.find((s) => s.id === skin)?.blurb}</p>
        </div>

        <div className="surface mt-6 p-5 text-center">
          <p className="mb-3 text-sm leading-relaxed">
            This is a personal project, invite only for now.
            If you would find it useful, say so and I will know there is interest.
          </p>
          <Link href="/request-access" className="btn primary">Request access</Link>
        </div>
      </main>
    </div>
  )
}
