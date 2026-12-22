import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import Link from 'next/link'
import { AppBar } from '@/components/chrome/AppBar'
import { SignOutButton } from '@/components/chrome/SignOutButton'
import { SkinSwitcher } from '@/components/chrome/SkinSwitcher'
import { currentHousehold } from '@/lib/db/server'
import { syncHealth } from '@/lib/queries'
import type { SkinId } from '@/lib/theme/tags'

/** The footer's buttons are smaller than the ones people use all the time. */
const FOOTER_BUTTON = { minHeight: 32, padding: '4px 10px', fontSize: 12 }

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const household = await currentHousehold()
  if (household.status === 'anonymous') redirect('/login')
  // Signed in, but not on the allowlist. Cannot go to /login, which would bounce
  // them straight back here.
  if (household.status === 'not_invited') redirect('/request-access')
  const householdId = household.householdId

  const [sync, cookieStore] = await Promise.all([syncHealth(householdId), cookies()])
  const raw = cookieStore.get('skin')?.value as SkinId | undefined
  const skin: SkinId = raw === 'b' || raw === 'c' ? raw : 'a'

  return (
    <div className="flex min-h-dvh flex-col">
      <AppBar sync={sync} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-4">{children}</main>
      <footer
        className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-3 px-4 py-4"
        style={{ borderTop: 'var(--rule)' }}
      >
        <SkinSwitcher current={skin} />
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <Link href="/settings" className="btn no-underline" style={FOOTER_BUTTON}>Settings</Link>
          <SignOutButton style={FOOTER_BUTTON} />
        </div>
      </footer>
    </div>
  )
}
