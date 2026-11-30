import type { PlanLabel, Wall } from '@/lib/types'

/**
 * The drawn part of a floor plan: walls, doors, windows and room names.
 * Shared by the plan view and the plan editor so both draw it the same way.
 *
 * `PlanWalls` goes inside the plan's `viewBox="0 0 1 1"` SVG. Every stroke uses
 * `vector-effect: non-scaling-stroke` (see globals.css), so widths are screen
 * pixels and stay even on a plan stretched to a non-square shape.
 *
 * Doors and windows are drawn after the walls and cut through them: a door is
 * a gap the colour of the sheet with a thin line across it, a window is the
 * wall with a pale stripe down its middle. That way a wall can be drawn
 * corner to corner and openings added on top, which is how people sketch.
 */
export function PlanWalls({
  walls, selectedIndex, onWallPointerDown,
}: {
  walls: Wall[]
  /** Editor only: the wall drawn highlighted. */
  selectedIndex?: number | null
  /** Editor only: makes each wall pickable. */
  onWallPointerDown?: (index: number, e: React.PointerEvent<SVGLineElement>) => void
}) {
  const ordered = walls
    .map((wall, index) => ({ wall, index }))
    // walls first, then the openings that cut them
    .sort((a, b) => rank(a.wall.kind) - rank(b.wall.kind))

  return (
    <g className="drawing" aria-hidden={onWallPointerDown ? undefined : true}>
      {ordered.map(({ wall, index }) => {
        const p = { x1: wall.a[0], y1: wall.a[1], x2: wall.b[0], y2: wall.b[1] }
        const selected = index === selectedIndex
        return (
          <g key={index} className={`plan-${wall.kind}`} data-selected={selected}>
            {wall.kind === 'wall' && <line className="stroke" {...p} />}
            {wall.kind === 'door' && (
              <>
                <line className="gap" {...p} />
                <line className="leaf" {...p} />
              </>
            )}
            {wall.kind === 'window' && (
              <>
                <line className="stroke" {...p} />
                <line className="glass" {...p} />
              </>
            )}
            {onWallPointerDown && (
              <line
                className="pick"
                {...p}
                onPointerDown={(e) => onWallPointerDown(index, e)}
              />
            )}
          </g>
        )
      })}
    </g>
  )
}

const rank = (kind: Wall['kind']) => (kind === 'wall' ? 0 : 1)

/**
 * Room names, as HTML positioned in percentages so the non-uniform viewBox
 * cannot squash the text. Not interactive here; the editor draws its own.
 */
export function PlanRoomLabels({ labels }: { labels: PlanLabel[] }) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {labels.map((label, i) => (
        <span
          key={i}
          className="roomname absolute whitespace-nowrap"
          style={{
            left: `${label.x * 100}%`,
            top: `${label.y * 100}%`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          {label.text}
        </span>
      ))}
    </div>
  )
}
