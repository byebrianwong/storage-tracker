import type { GlyphDef } from '../types'

/** The fallback for anything no other icon matches: a plain cardboard box. */
export const FALLBACK_GLYPH: GlyphDef = {
  key: 'box',
  label: 'Box',
  d: 'M3 9h18v11H3z M3 9l2-4h14l2 4 M12 5v4 M10 13h4',
  words: ['box', 'carton', 'package', 'parcel', 'storage box', 'crate'],
}

export const CORE: GlyphDef[] = [FALLBACK_GLYPH]
