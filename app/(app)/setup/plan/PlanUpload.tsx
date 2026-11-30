'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

type Props = {
  floorId: string
  /** Drives the copy: "Upload an image" or "Replace image". */
  hasPlan: boolean
}

const ACCEPT = '.png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf'

/** Matches MAX_UPLOAD_BYTES in the route, so the obvious case fails instantly. */
const MAX_BYTES = 25 * 1024 * 1024

/**
 * Section 5.1: upload a plan image. Optional since plans can be drawn; the
 * image goes under the drawing as something to trace.
 *
 * A plain fetch to the route handler rather than a Server Action, because the
 * PDF rasterizer has to stay on the Node runtime behind an explicit endpoint.
 * The route revalidates /setup/plan itself; the refresh here is what pulls the
 * new signed URL into this render.
 */
export function PlanUpload({ floorId, hasPlan }: Props) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function upload(file: File) {
    if (file.size > MAX_BYTES) {
      setError('That file is over the 25 MB limit')
      return
    }
    setBusy(true)
    setError(null)

    const body = new FormData()
    body.set('file', file)
    body.set('floorId', floorId)

    try {
      const response = await fetch('/api/plan/upload', { method: 'POST', body })
      const result = (await response.json()) as
        | { ok: true; data: { width: number; height: number } }
        | { ok: false; error: string }
      if (!result.ok) {
        setError(result.error)
        return
      }
      router.refresh()
    } catch {
      setError('The upload did not go through. Check your connection and try again.')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <>
      <label className="btn cursor-pointer" title="PNG, JPG or PDF, up to 25 MB">
        {busy ? 'Uploading' : hasPlan ? 'Replace image' : 'Upload an image'}
        <input
          ref={input}
          type="file"
          className="sr-only"
          accept={ACCEPT}
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void upload(file)
          }}
        />
      </label>

      {busy && (
        <p className="mono muted text-[10px]" role="status">
          Uploading and measuring the image. A large PDF takes a few seconds.
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm" style={{ color: 'var(--err)' }}>{error}</p>
      )}
    </>
  )
}
