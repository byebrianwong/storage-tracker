import 'server-only'
import { after } from 'next/server'

/**
 * Where to call ourselves. APP_URL wins when set; otherwise Vercel's own
 * variables, so a deployment does not need its own URL configured before it can
 * exist. VERCEL_PROJECT_PRODUCTION_URL is the stable production domain,
 * VERCEL_URL the per-deployment one, and both come without a scheme.
 */
export function selfUrl(): string | null {
  if (process.env.APP_URL) return process.env.APP_URL
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL
  return host ? `https://${host}` : null
}

/**
 * Section 7.4: after any mutation, start a drain so changes reach Notion (or
 * the app) within seconds. It must never fail or slow down the user's write.
 *
 * The request is sent inside `after()`. A plain fire-and-forget `fetch` does
 * not work on Vercel: the function is frozen as soon as the response is sent,
 * usually before the request leaves, so queued jobs waited for the daily cron.
 * `after()` keeps the function running until the callback finishes, up to the
 * route's maxDuration.
 *
 * The daily cron in vercel.json is still the safety net.
 */
export function dispatchDrain(): void {
  if (!process.env.NOTION_TOKEN) return // sync disabled, nothing to drain
  const base = selfUrl()
  if (!base) return

  const secret = process.env.CRON_SECRET
  after(async () => {
    try {
      const res = await fetch(`${base}/api/sync/drain`, {
        method: 'POST',
        headers: secret ? { authorization: `Bearer ${secret}` } : {},
        // No timeout. Vercel may cancel a function whose caller hangs up, so
        // this waits for the drain to finish (its maxDuration is 60s).
      })
      if (!res.ok) console.warn('[sync] drain dispatch got HTTP', res.status)
    } catch (err) {
      // Anything left in the queue is picked up by the next dispatch or the
      // daily cron.
      console.warn('[sync] drain dispatch failed:', (err as Error)?.message)
    }
  })
}
