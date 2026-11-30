'use client'

import { useId, useOptimistic, useState, useTransition, type CSSProperties } from 'react'
import { layoutElevation } from '@/lib/elevation/layout'
import { tagColor, TAG_NAMES } from '@/lib/theme/tags'
import { CONTAINER_KINDS, MAX_SIDES, type ContainerKind, type ZoneWithLayout } from '@/lib/types'
import {
  CLOSET_TEMPLATES, CLOSET_TEMPLATE_IDS, IMPLICIT_SIDE_ID, fitsOnShelf, nextLabel, orderedSides,
  placeOnShelf, shelfDisplayName, sideView, type ClosetTemplateId,
} from '@/lib/closet/sides'
import { cellAt, cellRect, moveTo, resizeTo, spanBetween } from '@/lib/closet/editor'
import { SidePicker } from '@/components/elevation/SidePicker'
import { addShelf, moveContainer, removeContainer, removeShelf, upsertContainer } from '@/app/actions/containers'
import {
  addSide, fillShelf, removeSide, reorderShelves, setUpCloset, updateShelf, updateSide,
} from '@/app/actions/closet'
import type { ActionResult } from '@/app/actions/items'

type Props = { zone: ZoneWithLayout }

type Shelf = ZoneWithLayout['shelves'][number]
type Container = Shelf['containers'][number]

/* -------------------------------------------------------------------------- */
/* Optimistic updates                                                          */
/* -------------------------------------------------------------------------- */

/**
 * Changes drawn before the server confirms them, so a drag lands where it was
 * dropped instead of flicking back for a round trip. Every action revalidates
 * this page, so the confirmed zone arrives with the action's response and
 * replaces these.
 */
type Op =
  | { type: 'move'; id: string; shelfId: string; start: number; span: number }
  | { type: 'add'; shelfId: string; container: Container }
  | { type: 'remove'; id: string }
  | { type: 'patch'; id: string; patch: Partial<Pick<Container, 'label' | 'kind' | 'color_tag'>> }

function applyOp(zone: ZoneWithLayout, op: Op): ZoneWithLayout {
  const without = (id: string) => zone.shelves.map((s) => ({
    ...s, containers: s.containers.filter((c) => c.id !== id),
  }))
  switch (op.type) {
    case 'move': {
      const moving = zone.shelves.flatMap((s) => s.containers).find((c) => c.id === op.id)
      if (!moving) return zone
      return {
        ...zone,
        shelves: without(op.id).map((s) => s.id === op.shelfId
          ? { ...s, containers: [...s.containers, { ...moving, shelf_id: s.id, col_start: op.start, col_span: op.span }] }
          : s),
      }
    }
    case 'add':
      return {
        ...zone,
        shelves: zone.shelves.map((s) => s.id === op.shelfId
          ? { ...s, containers: [...s.containers, op.container] }
          : s),
      }
    case 'remove':
      return { ...zone, shelves: without(op.id) }
    case 'patch':
      return {
        ...zone,
        shelves: zone.shelves.map((s) => ({
          ...s,
          containers: s.containers.map((c) => (c.id === op.id ? { ...c, ...op.patch } : c)),
        })),
      }
  }
}

/* -------------------------------------------------------------------------- */
/* Drags                                                                       */
/* -------------------------------------------------------------------------- */

type Drag =
  | {
    kind: 'move'; id: string; span: number; grabOffset: number
    from: { shelfIndex: number; start: number }
    to: { shelfIndex: number; start: number }
    client: [number, number]; moved: boolean
  }
  | { kind: 'resize'; id: string; edge: 'left' | 'right'; shelfIndex: number; start: number; span: number; to: { start: number; span: number } }
  | { kind: 'create'; shelfIndex: number; anchor: number; current: number }

/** Ids for containers drawn before the server has given them a real one. */
let pendingCount = 0
const nextPendingId = () => ++pendingCount

/** Pointer travel below which a press on a container is a click, not a move. */
const CLICK_SLOP_PX = 5

/**
 * The closet editor.
 *
 * A closet has one or more walls (sides). Pick a wall with the tabs; the
 * drawing shows its shelves exactly as the closet view will. Then:
 *
 *   drag across empty space on a shelf   add a container that wide
 *   drag a container                     move it, to another shelf too
 *   drag either edge of the selected one resize it
 *   arrow keys                           move; Shift resizes; Alt moves a shelf up or down
 *   Delete, Cmd or Ctrl D                remove, duplicate
 *
 * Shelves are listed beside the drawing to rename, reorder, resize, fill with
 * a row of identical bins, or remove. Walls can be added on the left or right,
 * which is how a reach-in becomes a walk-in.
 */
export function ClosetEditor({ zone: confirmed }: Props) {
  const [zone, optimistic] = useOptimistic(confirmed, applyOp)
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const sides = orderedSides(zone)
  const [sideId, setSideId] = useState<string>(sides[0].id)
  const side = sides.find((s) => s.id === sideId) ?? sides[0]
  const view = sideView(zone, side.id)
  const layout = layoutElevation(view)
  const cols = view.grid_cols
  const shelves = layout.shelves.map((laid) => view.shelves.find((s) => s.id === laid.id)!)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [focusLabel, setFocusLabel] = useState(0)
  const [drag, setDrag] = useState<Drag | null>(null)
  // The SVG element, kept in state so handlers can measure it without refs.
  const [svg, setSvg] = useState<SVGSVGElement | null>(null)

  const all = zone.shelves.flatMap((s) => s.containers.map((c) => ({ container: c, shelf: s })))
  const selected = all.find((e) => e.container.id === selectedId) ?? null

  /** Run a server action, with an optional optimistic change drawn first. */
  function run<T>(op: Op | null, action: () => Promise<ActionResult<T>>, after?: (data: T) => void) {
    setError(null)
    startTransition(async () => {
      if (op) optimistic(op)
      const result = await action()
      if (!result.ok) setError(result.error)
      else after?.(result.data)
    })
  }

  /* ----------------------------- containers ------------------------------ */

  function move(c: Container, shelfId: string, start: number, span: number) {
    run({ type: 'move', id: c.id, shelfId, start, span },
      () => moveContainer({ id: c.id, zoneId: zone.id, shelfId, colStart: start, colSpan: span }))
  }

  function create(shelf: Shelf, start: number, span: number, kind: ContainerKind = 'bin', label = nextLabel(zone)) {
    const temp: Container = {
      id: `pending-${nextPendingId()}`, shelf_id: shelf.id, label, kind,
      col_start: start, col_span: span, color_tag: null, notes: null, capacity_hint: null,
      sort_order: 0, item_count: 0,
    }
    run({ type: 'add', shelfId: shelf.id, container: temp },
      () => upsertContainer({ shelfId: shelf.id, zoneId: zone.id, label, kind, colStart: start, colSpan: span }),
      (data) => {
        setSelectedId(data.id)
        // Straight to naming it: the label field takes focus.
        setFocusLabel((n) => n + 1)
      })
  }

  function remove(c: Container) {
    if (c.item_count > 0) {
      setError(`Move the ${c.item_count} ${c.item_count === 1 ? 'item' : 'items'} in ${c.label} out first.`)
      return
    }
    setSelectedId(null)
    run({ type: 'remove', id: c.id }, () => removeContainer({ id: c.id, zoneId: zone.id }))
  }

  /** A copy in the next free space on the same shelf, else the shelf below. */
  function duplicate(c: Container, shelf: Shelf) {
    const order = [shelf, ...shelves.filter((s) => s.id !== shelf.id)]
    for (const target of order) {
      const at = placeOnShelf(target.containers, cols, c.col_span)
      if (at) {
        create(target, at.start, at.span, c.kind)
        return
      }
    }
    setError('There is no free space on this wall for a copy.')
  }

  function onContainerKey(e: React.KeyboardEvent, c: Container, shelfIndex: number) {
    const shelf = shelves[shelfIndex]
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(c); return }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate(c, shelf); return }
    if (e.key === 'Escape') { setSelectedId(null); return }

    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault()
      const target = shelves[shelfIndex + (e.key === 'ArrowUp' ? -1 : 1)]
      if (!target) return
      const at = fitsOnShelf(target.containers, cols, c.col_start, c.col_span, c.id)
        ? { start: c.col_start, span: c.col_span }
        : placeOnShelf(target.containers, cols, c.col_span)
      if (!at) { setError(`${target.name} is full.`); return }
      move(c, target.id, at.start, at.span)
      return
    }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const step = e.key === 'ArrowRight' ? 1 : -1
    const next = e.shiftKey
      ? { start: c.col_start, span: c.col_span + step }
      : { start: c.col_start + step, span: c.col_span }
    if (fitsOnShelf(shelf.containers, cols, next.start, next.span, c.id)) move(c, shelf.id, next.start, next.span)
  }

  /* ------------------------------- pointer -------------------------------- */

  function toSvg(e: { clientX: number; clientY: number }): [number, number] {
    const box = svg?.getBoundingClientRect()
    if (!box || box.width === 0) return [0, 0]
    const scale = layout.width / box.width
    return [(e.clientX - box.left) * scale, (e.clientY - box.top) * scale]
  }

  function onBackgroundDown(e: React.PointerEvent<SVGSVGElement>) {
    if (e.button !== 0) return
    const [x, y] = toSvg(e)
    const cell = cellAt(layout, cols, x, y)
    setSelectedId(null)
    if (!cell) return
    const shelf = shelves[cell.shelfIndex]
    if (!fitsOnShelf(shelf.containers, cols, cell.col, 1)) return
    e.preventDefault()
    svg?.setPointerCapture(e.pointerId)
    setDrag({ kind: 'create', shelfIndex: cell.shelfIndex, anchor: cell.col, current: cell.col })
  }

  function onContainerDown(e: React.PointerEvent, c: Container, shelfIndex: number) {
    if (e.button !== 0) return
    e.stopPropagation()
    e.preventDefault()
    setSelectedId(c.id)
    const [x] = toSvg(e)
    const cell = cellAt(layout, cols, x, cellRect(layout, cols, shelfIndex, c.col_start, 1).y + 1)
    svg?.setPointerCapture(e.pointerId)
    setDrag({
      kind: 'move', id: c.id, span: c.col_span,
      grabOffset: (cell?.col ?? c.col_start) - c.col_start,
      from: { shelfIndex, start: c.col_start },
      to: { shelfIndex, start: c.col_start },
      client: [e.clientX, e.clientY], moved: false,
    })
  }

  function onEdgeDown(e: React.PointerEvent, c: Container, shelfIndex: number, edge: 'left' | 'right') {
    e.stopPropagation()
    e.preventDefault()
    svg?.setPointerCapture(e.pointerId)
    setDrag({
      kind: 'resize', id: c.id, edge, shelfIndex, start: c.col_start, span: c.col_span,
      to: { start: c.col_start, span: c.col_span },
    })
  }

  function onPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!drag) return
    const [x, y] = toSvg(e)
    const cell = cellAt(layout, cols, x, y)
    if (drag.kind === 'create') {
      if (cell && cell.shelfIndex === drag.shelfIndex) setDrag({ ...drag, current: cell.col })
      else setDrag({ ...drag, current: cellAt(layout, cols, x, cellRect(layout, cols, drag.shelfIndex, 0, 1).y + 1)?.col ?? drag.current })
    } else if (drag.kind === 'move') {
      const moved = drag.moved || Math.hypot(e.clientX - drag.client[0], e.clientY - drag.client[1]) > CLICK_SLOP_PX
      const shelfIndex = cell?.shelfIndex ?? drag.to.shelfIndex
      const col = cell?.col ?? drag.to.start + drag.grabOffset
      setDrag({ ...drag, moved, to: { shelfIndex, start: moveTo(col, drag.grabOffset, drag.span, cols) } })
    } else {
      const col = cellAt(layout, cols, x, cellRect(layout, cols, drag.shelfIndex, 0, 1).y + 1)?.col ?? 0
      setDrag({ ...drag, to: resizeTo(drag.edge, col, drag.start, drag.span, cols) })
    }
  }

  /** The drag's result and whether it may land there. */
  function ghost(d: Drag): { shelfIndex: number; start: number; span: number; valid: boolean } {
    if (d.kind === 'create') {
      const { start, span } = spanBetween(d.anchor, d.current)
      return { shelfIndex: d.shelfIndex, start, span, valid: fitsOnShelf(shelves[d.shelfIndex].containers, cols, start, span) }
    }
    if (d.kind === 'move') {
      const shelf = shelves[d.to.shelfIndex]
      return { ...d.to, span: d.span, valid: fitsOnShelf(shelf.containers, cols, d.to.start, d.span, d.id) }
    }
    return {
      shelfIndex: d.shelfIndex, ...d.to,
      valid: fitsOnShelf(shelves[d.shelfIndex].containers, cols, d.to.start, d.to.span, d.id),
    }
  }

  function onPointerUp(e: React.PointerEvent<SVGSVGElement>) {
    if (svg?.hasPointerCapture(e.pointerId)) svg.releasePointerCapture(e.pointerId)
    const d = drag
    setDrag(null)
    if (!d) return
    const g = ghost(d)
    if (d.kind === 'move' && !d.moved) return
    if (!g.valid) {
      setError('That spot overlaps another container.')
      return
    }
    const shelf = shelves[g.shelfIndex]
    if (d.kind === 'create') {
      create(shelf, g.start, g.span)
      return
    }
    const c = all.find((entry) => entry.container.id === d.id)?.container
    if (!c) return
    if (shelf.id === c.shelf_id && g.start === c.col_start && g.span === c.col_span) return
    move(c, shelf.id, g.start, g.span)
  }

  /* -------------------------------- render -------------------------------- */

  const preview = drag ? ghost(drag) : null
  const draggingId = drag && drag.kind !== 'create' && (drag.kind !== 'move' || drag.moved) ? drag.id : null
  const noShelvesAnywhere = zone.shelves.length === 0
  const sideItems = (id: string) => sideView(zone, id).shelves
    .reduce((n, s) => n + s.containers.reduce((m, c) => m + c.item_count, 0), 0)

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">
        {noShelvesAnywhere && (
          <TemplatePicker
            pending={pending}
            onPick={(template) => run(null, () => setUpCloset({ zoneId: zone.id, template }), () => setSideId(''))}
          />
        )}

        <div className="mb-2 flex flex-wrap items-center gap-2">
          {sides.length > 1
            ? <SidePicker sides={sides} activeId={side.id} onChange={(id) => { setSideId(id); setSelectedId(null) }}
                          counts={Object.fromEntries(sides.map((s) => [s.id, sideItems(s.id)]))}
                          label={`Walls of ${zone.name}`} />
            : <p className="eyebrow">{side.name} wall</p>}
          <div className="ml-auto flex gap-1">
            <button type="button" className="btn sidetab" disabled={pending || sides.length >= MAX_SIDES || side.id === IMPLICIT_SIDE_ID}
                    onClick={() => run(null, () => addSide({ zoneId: zone.id, where: 'left' }), (d) => setSideId(d.id))}>
              + Wall on the left
            </button>
            <button type="button" className="btn sidetab" disabled={pending || sides.length >= MAX_SIDES || side.id === IMPLICIT_SIDE_ID}
                    onClick={() => run(null, () => addSide({ zoneId: zone.id, where: 'right' }), (d) => setSideId(d.id))}>
              + Wall on the right
            </button>
          </div>
        </div>

        <svg
          ref={setSvg}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="closet-editor block h-auto w-full select-none"
          style={{ touchAction: 'none' }}
          role="group"
          aria-label={`Containers on the ${side.name} wall of ${zone.name}`}
          onPointerDown={onBackgroundDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => setDrag(null)}
        >
          <defs>
            <pattern id="hatch" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
              <rect width="6" height="6" fill="var(--case-fill)" />
              <line x1="0" y1="0" x2="0" y2="6" stroke="var(--hair)" strokeWidth="1" />
            </pattern>
          </defs>

          <rect className="frame" x={layout.frame.x} y={layout.frame.y} width={layout.frame.w} height={layout.frame.h} />

          {layout.shelves.map((laid, shelfIndex) => (
            <g key={laid.id}>
              <text className="shelflabel" x={layout.frame.x + 8} y={laid.labelY}>{laid.name}</text>
              {/* Column guides, so the snap grid is visible. */}
              {Array.from({ length: cols - 1 }, (_, i) => {
                const x = cellRect(layout, cols, shelfIndex, i + 1, 1).x - 5
                return <line key={i} className="colguide" x1={x} y1={laid.labelY + 6} x2={x} y2={laid.boardY} />
              })}
              <line className="board" x1={layout.frame.x} y1={laid.boardY} x2={layout.frame.x + layout.frame.w} y2={laid.boardY} />

              {laid.containers.map((c) => {
                const full = shelves[shelfIndex].containers.find((x) => x.id === c.id)!
                const isSelected = c.id === selectedId
                const pendingRow = c.id.startsWith('pending-')
                return (
                  <g
                    key={c.id}
                    className="box editable"
                    data-selected={isSelected}
                    data-dragging={c.id === draggingId}
                    data-pending={pendingRow}
                    style={{ '--tag-color': tagColor(c.colorTag) } as CSSProperties}
                    tabIndex={pendingRow ? -1 : 0}
                    role="button"
                    aria-label={`${c.label}, columns ${full.col_start + 1} to ${full.col_start + full.col_span}. Arrow keys move, Shift resizes, Alt moves between shelves.`}
                    aria-pressed={isSelected}
                    onPointerDown={(e) => { if (!pendingRow) onContainerDown(e, full, shelfIndex) }}
                    onFocus={() => setSelectedId(c.id)}
                    onKeyDown={(e) => onContainerKey(e, full, shelfIndex)}
                  >
                    <rect className="body" x={c.x} y={c.y} width={c.w} height={c.h} />
                    <text className="boxtitle" x={c.x + c.w / 2} y={c.y + c.h / 2 + 3} textAnchor="middle">{c.label}</text>
                    {isSelected && !pendingRow && (['left', 'right'] as const).map((edge) => (
                      <rect
                        key={edge}
                        className="edge"
                        x={edge === 'left' ? c.x - 6 : c.x + c.w - 6}
                        y={c.y}
                        width={12}
                        height={c.h}
                        onPointerDown={(e) => onEdgeDown(e, full, shelfIndex, edge)}
                      />
                    ))}
                  </g>
                )
              })}
            </g>
          ))}

          {preview && (drag?.kind !== 'move' || drag.moved) && (() => {
            const r = cellRect(layout, cols, preview.shelfIndex, preview.start, preview.span)
            return <rect className="ghost" data-valid={preview.valid} x={r.x} y={r.y} width={r.w} height={r.h} />
          })()}

          {layout.shelves.length === 0 && (
            <text className="shelflabel" x={layout.width / 2} y={layout.height / 2} textAnchor="middle">
              No shelves on this wall yet. Add one on the right.
            </text>
          )}
        </svg>

        {error && <p role="alert" className="mt-2 text-sm" style={{ color: 'var(--err)' }}>{error}</p>}
        <p className="muted mt-2 text-xs leading-relaxed">
          Drag across an empty part of a shelf to add a container that wide. Drag a container to move it,
          or the edges of the selected one to resize it. Keys: arrows move, Shift and an arrow resizes,
          Alt and up or down changes shelf, Delete removes, Cmd or Ctrl D duplicates.
        </p>
      </div>

      <div className="grid content-start gap-3">
        {selected && !selected.container.id.startsWith('pending-') && (
          <ContainerForm
            key={selected.container.id}
            zone={zone}
            container={selected.container}
            shelf={selected.shelf}
            autoFocus={focusLabel}
            pending={pending}
            onSave={(patch) => run({ type: 'patch', id: selected.container.id, patch },
              () => upsertContainer({
                id: selected.container.id, shelfId: selected.shelf.id, zoneId: zone.id,
                label: patch.label, kind: patch.kind, colorTag: patch.color_tag,
                colStart: selected.container.col_start, colSpan: selected.container.col_span,
              }))}
            onMoveTo={(shelfId) => {
              const target = zone.shelves.find((s) => s.id === shelfId)
              if (!target) return
              const targetCols = sideView(zone, target.side_id).grid_cols
              const at = placeOnShelf(target.containers, targetCols, selected.container.col_span)
              if (!at) { setError(`${target.name} is full.`); return }
              if (target.side_id !== side.id && zone.sides.length > 0) setSideId(target.side_id)
              move(selected.container, target.id, at.start, at.span)
            }}
            onDuplicate={() => duplicate(selected.container, selected.shelf)}
            onDelete={() => remove(selected.container)}
          />
        )}

        <ShelfPanel
          key={side.id}
          zone={zone}
          sideId={side.id}
          cols={cols}
          shelves={shelves}
          pending={pending}
          run={run}
        />

        {side.id !== IMPLICIT_SIDE_ID && (
          <WallPanel
            key={`wall-${side.id}-${side.name}-${side.grid_cols}`}
            zoneId={zone.id}
            side={side}
            canRemove={sides.length > 1}
            items={sideItems(side.id)}
            pending={pending}
            run={run}
          />
        )}
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */

type Run = <T>(op: Op | null, action: () => Promise<ActionResult<T>>, after?: (data: T) => void) => void

function TemplatePicker({ pending, onPick }: { pending: boolean; onPick: (t: ClosetTemplateId) => void }) {
  return (
    <section className="surface mb-3 p-3">
      <h2 className="eyebrow mb-1">Quick setup</h2>
      <p className="muted mb-2 text-sm">This closet has no shelves yet. Start from a common layout, then adjust it.</p>
      <div className="grid gap-1.5 sm:grid-cols-3">
        {CLOSET_TEMPLATE_IDS.filter((id) => id !== 'blank').map((id) => (
          <button key={id} type="button" className="choice text-left" disabled={pending} onClick={() => onPick(id)}>
            <span className="block text-sm font-medium">{CLOSET_TEMPLATES[id].label}</span>
            <span className="muted block text-xs">{CLOSET_TEMPLATES[id].blurb}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

function ContainerForm({
  zone, container, shelf, autoFocus, pending, onSave, onMoveTo, onDuplicate, onDelete,
}: {
  zone: ZoneWithLayout
  container: Container
  shelf: Shelf
  autoFocus: number
  pending: boolean
  onSave: (patch: { label: string; kind: ContainerKind; color_tag: string | null }) => void
  onMoveTo: (shelfId: string) => void
  onDuplicate: () => void
  onDelete: () => void
}) {
  const [label, setLabel] = useState(container.label)
  const [kind, setKind] = useState<ContainerKind>(container.kind)
  const [colorTag, setColorTag] = useState(container.color_tag ?? '')
  const ids = useId()
  const dirty = label.trim() !== container.label || kind !== container.kind || (colorTag || null) !== container.color_tag

  const save = () => {
    if (!label.trim() || !dirty) return
    onSave({ label: label.trim(), kind, color_tag: colorTag || null })
  }

  return (
    <form className="surface p-3" onSubmit={(e) => { e.preventDefault(); save() }}>
      <h2 className="eyebrow mb-2">Container</h2>
      <div className="grid gap-2">
        <label className="grid gap-1">
          <span className="eyebrow">Label</span>
          <input
            key={autoFocus}
            id={`${ids}-label`}
            className="field"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onBlur={save}
            autoFocus={autoFocus > 0}
            onFocus={(e) => e.currentTarget.select()}
          />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="grid gap-1">
            <span className="eyebrow">Kind</span>
            <select className="field" value={kind} onChange={(e) => setKind(e.target.value as ContainerKind)}>
              {CONTAINER_KINDS.map((k) => <option key={k} value={k}>{k.replace('_', ' ')}</option>)}
            </select>
          </label>
          <label className="grid gap-1">
            <span className="eyebrow">Category</span>
            <select className="field" value={colorTag} onChange={(e) => setColorTag(e.target.value)}>
              <option value="">None</option>
              {TAG_NAMES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
        </div>
        <label className="grid gap-1">
          <span className="eyebrow">Shelf</span>
          <select className="field" value={shelf.id} onChange={(e) => onMoveTo(e.target.value)}>
            {zone.shelves.map((s) => <option key={s.id} value={s.id}>{shelfDisplayName(zone, s)}</option>)}
          </select>
        </label>
        <p className="mono muted text-[10px]">
          Columns {container.col_start + 1} to {container.col_start + container.col_span} · {container.item_count}{' '}
          {container.item_count === 1 ? 'item' : 'items'}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn primary" disabled={pending || !dirty || !label.trim()}>Save</button>
          <button type="button" className="btn" onClick={onDuplicate} disabled={pending}>Duplicate</button>
          <button type="button" className="btn" style={{ color: 'var(--err)' }} onClick={onDelete} disabled={pending}>
            Delete
          </button>
        </div>
      </div>
    </form>
  )
}

function ShelfPanel({ zone, sideId, cols, shelves, pending, run }: {
  zone: ZoneWithLayout
  sideId: string
  cols: number
  shelves: Shelf[]
  pending: boolean
  run: Run
}) {
  const [name, setName] = useState('')
  const realSide = sideId !== IMPLICIT_SIDE_ID

  function reorder(index: number, by: -1 | 1) {
    const ids = shelves.map((s) => s.id)
    const target = index + by
    if (target < 0 || target >= ids.length || !realSide) return
    ;[ids[index], ids[target]] = [ids[target], ids[index]]
    run(null, () => reorderShelves({ zoneId: zone.id, sideId, ids }))
  }

  return (
    <section className="surface p-3">
      <h2 className="eyebrow mb-2">Shelves, top to bottom</h2>
      <ul className="mb-2 grid list-none gap-2 p-0">
        {shelves.map((s, i) => (
          <ShelfRow
            key={`${s.id}-${s.name}-${s.height_units}`}
            zone={zone}
            shelf={s}
            cols={cols}
            first={i === 0}
            last={i === shelves.length - 1}
            canReorder={realSide}
            pending={pending}
            run={run}
            onMove={(by) => reorder(i, by)}
          />
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          run(null, () => addShelf({ zoneId: zone.id, sideId: realSide ? sideId : undefined, name: name.trim() }),
            () => setName(''))
        }}
      >
        <input className="field" value={name} onChange={(e) => setName(e.target.value)}
               placeholder="New shelf, e.g. Top shelf" aria-label="New shelf name" />
        <button className="btn shrink-0" type="submit" disabled={pending || !name.trim()}>Add</button>
      </form>
    </section>
  )
}

function ShelfRow({ zone, shelf, cols, first, last, canReorder, pending, run, onMove }: {
  zone: ZoneWithLayout
  shelf: Shelf
  cols: number
  first: boolean
  last: boolean
  canReorder: boolean
  pending: boolean
  run: Run
  onMove: (by: -1 | 1) => void
}) {
  const [name, setName] = useState(shelf.name)
  const [count, setCount] = useState(Math.min(3, cols))
  const empty = shelf.containers.length === 0

  return (
    <li className="rule grid gap-1.5 pb-2 last:border-b-0">
      <div className="flex items-center gap-1">
        <input
          className="field"
          style={{ padding: '4px 8px' }}
          value={name}
          aria-label="Shelf name"
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            if (name.trim() && name.trim() !== shelf.name) {
              run(null, () => updateShelf({ id: shelf.id, zoneId: zone.id, name: name.trim() }))
            }
          }}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
        />
        <button type="button" className="iconbtn" aria-label={`Move ${shelf.name} up`} disabled={!canReorder || first || pending} onClick={() => onMove(-1)}>↑</button>
        <button type="button" className="iconbtn" aria-label={`Move ${shelf.name} down`} disabled={!canReorder || last || pending} onClick={() => onMove(1)}>↓</button>
        <button
          type="button"
          className="iconbtn"
          aria-label={`Remove ${shelf.name}`}
          disabled={pending}
          onClick={() => {
            if (!empty && !window.confirm(`Remove ${shelf.name} and its ${shelf.containers.length} containers?`)) return
            run(null, () => removeShelf({ id: shelf.id, zoneId: zone.id }))
          }}
        >×</button>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <label className="flex items-center gap-1">
          <span className="muted">Height</span>
          <select
            className="field"
            style={{ width: 'auto', padding: '2px 6px', fontSize: 12 }}
            value={shelf.height_units}
            onChange={(e) => run(null, () => updateShelf({ id: shelf.id, zoneId: zone.id, heightUnits: Number(e.target.value) }))}
          >
            {[1, 2, 3, 4].map((h) => <option key={h} value={h}>{h === 1 ? 'Short' : h === 2 ? 'Tall' : h === 3 ? 'Taller' : 'Full'}</option>)}
          </select>
        </label>
        {empty && (
          <form
            className="flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault()
              const labels: string[] = []
              for (let i = 0; i < count; i++) labels.push(nextLabel(zone, labels))
              run(null, () => fillShelf({ zoneId: zone.id, shelfId: shelf.id, labels }))
            }}
          >
            <span className="muted">Fill with</span>
            <input className="field mono" type="number" min={1} max={cols} value={count}
                   style={{ width: 52, padding: '2px 6px', fontSize: 12 }}
                   aria-label={`How many bins to fill ${shelf.name} with`}
                   onChange={(e) => setCount(Math.max(1, Math.min(cols, Number(e.target.value) || 1)))} />
            <button type="submit" className="btn" style={{ minHeight: 26, padding: '2px 8px', fontSize: 12 }} disabled={pending}>
              bins
            </button>
          </form>
        )}
      </div>
    </li>
  )
}

function WallPanel({ zoneId, side, canRemove, items, pending, run }: {
  zoneId: string
  side: ZoneWithLayout['sides'][number]
  canRemove: boolean
  items: number
  pending: boolean
  run: Run
}) {
  const [name, setName] = useState(side.name)
  const [gridCols, setGridCols] = useState(String(side.grid_cols))
  const dirty = name.trim() !== side.name || Number(gridCols) !== side.grid_cols

  return (
    <form
      className="surface p-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!dirty) return
        run(null, () => updateSide({
          id: side.id, zoneId,
          ...(name.trim() !== side.name ? { name: name.trim() } : {}),
          ...(Number(gridCols) !== side.grid_cols ? { gridCols: Number(gridCols) } : {}),
        }))
      }}
    >
      <h2 className="eyebrow mb-2">This wall</h2>
      <div className="grid grid-cols-[1fr_80px] gap-2">
        <label className="grid gap-1">
          <span className="eyebrow">Name</span>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="grid gap-1">
          <span className="eyebrow">Columns</span>
          <input className="field mono" type="number" min={1} max={48} value={gridCols}
                 onChange={(e) => setGridCols(e.target.value)} />
        </label>
      </div>
      <p className="mono muted mt-1 text-[10px]">Columns set how finely containers line up. A wider wall usually wants more.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="submit" className="btn" disabled={pending || !dirty}>Save wall</button>
        {canRemove && (
          <button
            type="button"
            className="btn"
            style={{ color: 'var(--err)' }}
            disabled={pending || items > 0}
            title={items > 0 ? 'Move the items on this wall out first' : undefined}
            onClick={() => {
              if (!window.confirm(`Remove the ${side.name} wall and its shelves?`)) return
              run(null, () => removeSide({ id: side.id, zoneId }))
            }}
          >
            Remove wall
          </button>
        )}
      </div>
    </form>
  )
}
