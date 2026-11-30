import { iconFor } from '@/lib/icons'

type Props = {
  item: { name: string; category?: string | null; tags?: readonly string[] | null }
  size?: number
  className?: string
}

/**
 * The picture for an item, picked from its name, then its category, then its
 * tags. Decorative: the item name is always written next to it, so screen
 * readers skip the icon.
 */
export function ItemIcon({ item, size = 18, className }: Props) {
  const glyph = iconFor(item)
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24"
      className={className}
      fill="none" stroke="currentColor" strokeWidth={1.5}
      strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" focusable="false"
      data-icon={glyph.key}
    >
      <path d={glyph.d} />
    </svg>
  )
}
