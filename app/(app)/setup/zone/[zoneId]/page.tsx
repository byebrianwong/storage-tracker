import Link from 'next/link'
import { notFound } from 'next/navigation'
import { zoneWithLayout } from '@/lib/queries'
import { ClosetEditor } from './ClosetEditor'

export default async function ZoneSetupPage({
  params,
}: { params: Promise<{ zoneId: string }> }) {
  const { zoneId } = await params
  const zone = await zoneWithLayout(zoneId)
  if (!zone) notFound()

  return (
    <>
      <nav className="mono muted mb-3 text-[11px]" aria-label="Breadcrumb">
        <Link href="/plan" className="no-underline" style={{ color: 'var(--muted)' }}>Home</Link>
        <span aria-hidden="true"> / </span>
        <Link href={`/zone/${zone.id}`} className="no-underline" style={{ color: 'var(--muted)' }}>
          {zone.name}
        </Link>
        <span aria-hidden="true"> / </span>
        <span style={{ color: 'var(--ink)' }}>Edit closet</span>
      </nav>

      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Closet editor</p>
          <h1 className="zonename">{zone.name}</h1>
        </div>
        <Link className="mono muted text-[11px] no-underline" href={`/zone/${zone.id}`}>
          Done, view the closet
        </Link>
      </div>

      <ClosetEditor zone={zone} />
    </>
  )
}
