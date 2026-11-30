'use client'

import { useState, Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { supabaseBrowser } from '@/lib/db/browser'

function linkErrorMessage(code: string): string {
  if (code === 'missing_token') {
    return 'That sign in link was incomplete. Send a new one below.'
  }
  if (/code verifier/i.test(code)) {
    return 'That sign in link was opened in a different browser from the one that asked for it. Send a new one below and open it in this browser.'
  }
  if (/expired|invalid/i.test(code)) {
    return 'That sign in link has expired or was already used. Send a new one below.'
  }
  return `That sign in link didn't work (${code.replace(/\.$/, '')}). Send a new one below.`
}

function LoginForm() {
  const params = useSearchParams()
  const next = params.get('next') ?? '/plan'
  // /auth/confirm sends people back here with ?error= when a link fails.
  // Show it, or a failed link looks like nothing happened.
  const linkError = params.get('error')
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>(
    linkError ? 'error' : 'idle',
  )
  const [message, setMessage] = useState(linkError ? linkErrorMessage(linkError) : '')

  async function send(e: React.FormEvent) {
    e.preventDefault()
    setState('sending')
    const supabase = supabaseBrowser()
    const redirect = new URL('/auth/confirm', window.location.origin)
    redirect.searchParams.set('next', next)
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirect.toString() },
    })
    if (error) {
      setState('error')
      setMessage(error.message)
    } else {
      setState('sent')
    }
  }

  if (state === 'sent') {
    return (
      <div className="surface p-6">
        <h1 className="brand mb-3">Check your email</h1>
        <p className="text-sm leading-relaxed">
          We sent a sign in link to <span className="mono">{email}</span>. Open it on this
          device and you will land back here.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={send} className="surface p-6">
      <h1 className="brand mb-1">Where is it</h1>
      <p className="muted mb-5 text-sm">Sign in with a magic link. No password.</p>

      <label htmlFor="email" className="eyebrow mb-2 block">Email</label>
      <input
        id="email"
        className="field mb-4"
        type="email"
        required
        autoComplete="email"
        autoFocus
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
      />

      <button className="btn primary w-full" type="submit" disabled={state === 'sending'}>
        {state === 'sending' ? 'Sending…' : 'Send magic link'}
      </button>

      {state === 'error' && (
        <p role="alert" className="mt-3 text-sm" style={{ color: 'var(--err)' }}>{message}</p>
      )}

      <p className="muted mt-4 text-center text-sm">
        Accounts are invite only. <Link href="/demo">Try the demo</Link> — no account needed.
      </p>
    </form>
  )
}

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm items-center px-4">
      <div className="w-full">
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  )
}
