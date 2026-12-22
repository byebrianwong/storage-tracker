'use server'

import { redirect } from 'next/navigation'
import { supabaseServer } from '@/lib/db/server'
import type { ActionResult } from './items'

/**
 * Sign out of this app in this browser.
 *
 * The scope matters. Supabase signs out every session a person has unless told
 * otherwise, and this Supabase project is shared with other apps, so the
 * default would sign them out of those too.
 */
export async function signOut(): Promise<ActionResult> {
  const supabase = await supabaseServer()
  const { error } = await supabase.auth.signOut({ scope: 'local' })
  if (error) return { ok: false, error: error.message }
  redirect('/login')
}
