import Link from 'next/link'
import { redirect } from 'next/navigation'
import { currentHouseholdId, supabaseServer } from '@/lib/db/server'
import { isNotionConfigured } from '@/lib/notion/client'

export const metadata = { title: 'Settings' }

/**
 * The settings index: Notion sync, and who can sign in. Linked from the footer.
 */
export default async function SettingsPage() {
  const householdId = await currentHouseholdId()
  if (!householdId) redirect('/login')

  const supabase = await supabaseServer()
  const [{ count: openConflicts }, { count: queued }, { count: waiting }] = await Promise.all([
    supabase.from('sync_conflicts').select('id', { count: 'exact', head: true })
      .eq('household_id', householdId).is('resolved_at', null),
    supabase.from('sync_jobs').select('id', { count: 'exact', head: true })
      .eq('household_id', householdId).in('status', ['queued', 'running']),
    supabase.from('access_requests').select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
  ])

  const configured = isNotionConfigured()
  const state: 'ok' | 'pending' | 'error' =
    !configured ? 'pending'
      : (openConflicts ?? 0) > 0 ? 'error'
        : (queued ?? 0) > 0 ? 'pending' : 'ok'

  const summary = !configured
    ? 'Not connected yet'
    : (openConflicts ?? 0) > 0
      ? `${openConflicts} unresolved ${openConflicts === 1 ? 'conflict' : 'conflicts'}`
      : (queued ?? 0) > 0
        ? `${queued} queued`
        : 'Everything in sync'

  return (
    <>
      <div className="mb-3">
        <p className="eyebrow">Settings</p>
        <h1 className="zonename">Settings</h1>
      </div>

      <ul className="grid list-none gap-3 p-0">
        <li>
          <Link href="/settings/sync" className="surface block p-4 no-underline" style={{ color: 'var(--ink)' }}>
            <div className="flex items-center justify-between gap-3">
              <span className="zonename">Notion sync</span>
              <span className="mono muted flex items-center gap-1.5 text-[11px]">
                <span className="dot" data-state={state} aria-hidden="true" />
                {summary}
              </span>
            </div>
            <p className="muted mt-1 text-sm">
              Connection status, the sync log, conflicts and a manual reconcile.
            </p>
          </Link>
        </li>
        <li>
          <Link href="/settings/access" className="surface block p-4 no-underline" style={{ color: 'var(--ink)' }}>
            <div className="flex items-center justify-between gap-3">
              <span className="zonename">Access</span>
              <span className="mono muted flex items-center gap-1.5 text-[11px]">
                <span className="dot" data-state={(waiting ?? 0) > 0 ? 'pending' : 'ok'} aria-hidden="true" />
                {(waiting ?? 0) > 0 ? `${waiting} waiting` : 'Nobody waiting'}
              </span>
            </div>
            <p className="muted mt-1 text-sm">
              Approve or decline people who asked for an account.
            </p>
          </Link>
        </li>
      </ul>
    </>
  )
}
