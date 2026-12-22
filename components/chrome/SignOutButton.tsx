'use client'

import { useState, useTransition, type CSSProperties } from 'react'
import { signOut } from '@/app/actions/session'

export function SignOutButton({ style }: { style?: CSSProperties }) {
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  return (
    <>
      <button
        type="button"
        className="btn"
        style={style}
        disabled={pending}
        onClick={() => {
          setError(null)
          start(async () => {
            // On success the action redirects, so it only returns on failure.
            const result = await signOut()
            if (result && !result.ok) setError(result.error)
          })
        }}
      >
        {pending ? 'Signing out…' : 'Sign out'}
      </button>
      {error && <span role="alert" className="text-sm" style={{ color: 'var(--err)' }}>{error}</span>}
    </>
  )
}
