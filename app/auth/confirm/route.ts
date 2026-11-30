import { NextResponse, type NextRequest } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { supabaseServer, currentHousehold } from '@/lib/db/server'

/**
 * Magic link landing. Signs the user in, then makes sure they have a
 * household before letting them into the app, so first login lands on a
 * working plan view rather than an empty one.
 *
 * Supabase can send two kinds of link here:
 * - `?code=…` comes from Supabase's default email template. The browser client
 *   uses the PKCE flow, so the code is swapped for a session using a verifier
 *   cookie that was set when the link was requested. This only works in the
 *   browser that asked for the link.
 * - `?token_hash=…&type=…` comes from a custom email template that links here
 *   directly. It works in any browser.
 * The Supabase project is shared with other apps, so we can't rely on its email
 * template being customised for this app. We accept both.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get('code')
  const token_hash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const next = searchParams.get('next') ?? '/plan'

  if (!code && !(token_hash && type)) {
    return NextResponse.redirect(`${origin}/login?error=missing_token`)
  }

  const supabase = await supabaseServer()
  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : await supabase.auth.verifyOtp({ type: type!, token_hash: token_hash! })
  if (error) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error.message)}`)
  }

  // Triggers the bootstrap so first login lands on a working plan. A
  // not-invited result is not an error here; the app layout shows that screen.
  await currentHousehold()

  // Only ever redirect to a path on this origin, never to a caller supplied URL.
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/plan'
  return NextResponse.redirect(`${origin}${safeNext}`)
}
