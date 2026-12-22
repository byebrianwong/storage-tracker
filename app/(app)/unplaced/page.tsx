import Link from 'next/link'
import { redirect } from 'next/navigation'
import { currentHouseholdId } from '@/lib/db/server'
import { moveTargets, unplacedItems } from '@/lib/queries'
import { UnplacedList } from './UnplacedList'

export const metadata = { title: 'Items with no location' }

/**
 * Items that are not in any box.
 *
 * Deleting a box, shelf, wall or storage area is refused while items are in
 * it, so this should stay empty. It exists for items that lost their box
 * before storage areas had that check.
 */
export default async function UnplacedPage({
  searchParams,
}: { searchParams: Promise<{ item?: string }> }) {
  const householdId = await currentHouseholdId()
  if (!householdId) redirect('/login')

  const [{ item }, items, targets] = await Promise.all([
    searchParams, unplacedItems(householdId), moveTargets(),
  ])

  return (
    <>
      <nav className="mono muted mb-3 text-[11px]" aria-label="Breadcrumb">
        <Link href="/plan" className="no-underline" style={{ color: 'var(--muted)' }}>Home</Link>
        <span aria-hidden="true"> / </span>
        <span style={{ color: 'var(--ink)' }}>No location</span>
      </nav>

      <div className="mb-3">
        <p className="eyebrow">Not in any box</p>
        <h1 className="zonename">Items with no location</h1>
      </div>

      <UnplacedList items={items} targets={targets} openId={item ?? null} />
    </>
  )
}
