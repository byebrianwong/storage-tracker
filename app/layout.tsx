import type { Metadata, Viewport } from 'next'
import { cookies } from 'next/headers'
import localFont from 'next/font/local'
import type { SkinId } from '@/lib/theme/tags'
import './globals.css'

/*
  Fonts are files in app/fonts, not downloaded from Google at build time.

  next/font/google fetches every font file from Google on each build. On
  Vercel that fetch fails now and then, and Turbopack then fails the whole
  build ("Can't resolve '@vercel/turbopack-next/internal/font/google/font'").
  Files in the repo mean the build never touches the network for fonts.

  These are the same Latin files Google serves. Plex Sans, Bitter and Outfit
  are variable fonts, one file for every weight; the weight range is the one
  the app uses. All five are under the SIL Open Font License, which asks for
  the license to travel with the files: see app/fonts/licenses.

  The page still loads them from this site, never from fonts.googleapis.com,
  so there is no third party origin to allow in a CSP.
*/
const plexSans = localFont({
  src: './fonts/ibm-plex-sans-latin-variable.woff2',
  weight: '400 600',
  variable: '--font-plex-sans',
  display: 'swap',
})
const plexMono = localFont({
  src: [
    { path: './fonts/ibm-plex-mono-latin-400.woff2', weight: '400', style: 'normal' },
    { path: './fonts/ibm-plex-mono-latin-500.woff2', weight: '500', style: 'normal' },
  ],
  variable: '--font-plex-mono',
  display: 'swap',
  // The local loader can only size a fallback to Arial or Times New Roman,
  // both wrong for a monospace font. The CSS falls back to ui-monospace.
  adjustFontFallback: false,
})
const courierPrime = localFont({
  src: [
    { path: './fonts/courier-prime-latin-400.woff2', weight: '400', style: 'normal' },
    { path: './fonts/courier-prime-latin-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-courier-prime',
  display: 'swap',
  adjustFontFallback: false,
})
const bitter = localFont({
  src: './fonts/bitter-latin-variable.woff2',
  weight: '400 600',
  variable: '--font-bitter',
  display: 'swap',
  adjustFontFallback: 'Times New Roman',
})
const outfit = localFont({
  src: './fonts/outfit-latin-variable.woff2',
  weight: '400 700',
  variable: '--font-outfit',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Where is it',
  description: 'Home storage inventory',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
}

const SKIN_COOKIE = 'skin'
const VALID: SkinId[] = ['a', 'b', 'c']

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Section 9.5: one attribute on the root element drives the whole visual
  // direction. Read server side so there is no flash of the wrong skin.
  const raw = (await cookies()).get(SKIN_COOKIE)?.value as SkinId | undefined
  const skin: SkinId = raw && VALID.includes(raw) ? raw : 'a'

  const fonts = [plexSans, plexMono, courierPrime, bitter, outfit]
    .map((f) => f.variable).join(' ')

  return (
    <html lang="en" data-skin={skin} className={`${fonts} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  )
}
