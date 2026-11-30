'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { removePlanImage, resizeFloor } from '@/app/actions/floors'
import type { PlanFrame } from '@/lib/plan/drawing'
import { PlanUpload } from './PlanUpload'

type Props = {
  floorId: string
  frame: PlanFrame
}

/**
 * The plan's real size, and the optional image under it.
 *
 * Size matters for a drawn plan: it is the grid the walls snap to and what
 * the measurements read. With an image, the image sets the shape, so only the
 * width is asked for; it sets the scale.
 */
export function PlanSettings({ floorId, frame }: Props) {
  const router = useRouter()
  const [width, setWidth] = useState(String(round(frame.widthFt)))
  const [depth, setDepth] = useState(String(round(frame.depthFt)))
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  const dirty = Number(width) !== round(frame.widthFt) || (!frame.hasImage && Number(depth) !== round(frame.depthFt))

  function applySize() {
    setError(null)
    start(async () => {
      const result = await resizeFloor({
        floorId,
        widthFt: Number(width),
        // With an image the depth follows from its shape; send it consistent.
        depthFt: frame.hasImage ? Number(width) / frame.ratio : Number(depth),
      })
      if (!result.ok) setError(result.error)
      else router.refresh()
    })
  }

  function dropImage() {
    if (!window.confirm('Remove the uploaded image? Walls, names and storage areas stay where they are.')) return
    setError(null)
    start(async () => {
      const result = await removePlanImage({ floorId })
      if (!result.ok) setError(result.error)
      else router.refresh()
    })
  }

  return (
    <div className="surface mb-3 flex flex-wrap items-end gap-x-5 gap-y-3 p-3">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => { e.preventDefault(); if (dirty) applySize() }}
      >
        <label className="grid gap-1">
          <span className="eyebrow">Width, ft</span>
          <input className="field mono" style={{ width: 84 }} type="number" min={1} max={500} step={0.5}
                 value={width} onChange={(e) => setWidth(e.target.value)} />
        </label>
        {!frame.hasImage && (
          <label className="grid gap-1">
            <span className="eyebrow">Depth, ft</span>
            <input className="field mono" style={{ width: 84 }} type="number" min={1} max={500} step={0.5}
                   value={depth} onChange={(e) => setDepth(e.target.value)} />
          </label>
        )}
        <button className="btn" type="submit" disabled={!dirty || pending}>
          {frame.hasImage ? 'Set scale' : 'Resize'}
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <PlanUpload floorId={floorId} hasPlan={frame.hasImage} />
        {frame.hasImage && (
          <button type="button" className="btn" onClick={dropImage} disabled={pending}>Remove image</button>
        )}
      </div>

      <p className="mono muted basis-full text-[10px] leading-snug">
        {frame.hasImage
          ? 'The image sets the plan’s shape. Draw walls over it, or remove it and keep the drawing.'
          : 'No image needed. Resizing keeps everything drawn at the same place in feet. An uploaded image (optional) goes underneath to trace over and sets the plan’s shape.'}
      </p>
      {error && <p role="alert" className="basis-full text-sm" style={{ color: 'var(--err)' }}>{error}</p>}
    </div>
  )
}

const round = (n: number) => Math.round(n * 100) / 100
