import type { GlyphDef } from './types'
import { CORE, FALLBACK_GLYPH } from './glyphs/core'
import clothing from './glyphs/clothing'
import bath from './glyphs/bath'
import cleaning from './glyphs/cleaning'
import kitchen from './glyphs/kitchen'
import home from './glyphs/home'
import kids from './glyphs/kids'
import tools from './glyphs/tools'
import electronics from './glyphs/electronics'
import office from './glyphs/office'
import seasonal from './glyphs/seasonal'
import outdoors from './glyphs/outdoors'
import pets from './glyphs/pets'
import garden from './glyphs/garden'
import hobbies from './glyphs/hobbies'

export type { GlyphDef } from './types'
export { FALLBACK_GLYPH }

/** The icons by theme. The theme is only for organising the source files. */
export const GLYPH_GROUPS: Record<string, GlyphDef[]> = {
  core: CORE,
  clothing,
  bath,
  cleaning,
  kitchen,
  home,
  kids,
  tools,
  electronics,
  office,
  seasonal,
  outdoors,
  pets,
  garden,
  hobbies,
}

/** Every icon, in contact sheet order. */
export const GLYPHS: GlyphDef[] = Object.values(GLYPH_GROUPS).flat()

const BY_KEY = new Map(GLYPHS.map((g) => [g.key, g]))

/** Phrase (one to three words, singular) to icon. */
const BY_WORD = new Map<string, GlyphDef>()
for (const g of GLYPHS) for (const w of g.words) BY_WORD.set(w, g)

const MAX_PHRASE = 3

export function glyphByKey(key: string): GlyphDef | undefined {
  return BY_KEY.get(key)
}

/**
 * A rough English singular. It only has to be good enough to turn the plural
 * nouns people type into item names ("gloves", "batteries", "boxes") into the
 * singular words the icon table uses. Words that end in s in the singular
 * ("glasses", "scissors") are listed in the table as typed, and the raw word
 * is always tried before this.
 */
export function singular(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`
  if (word.length > 4 && /(ches|shes|sses|xes|zes)$/.test(word)) return word.slice(0, -2)
  if (word.length > 3 && word.endsWith('s') && !/(ss|us|is)$/.test(word)) return word.slice(0, -1)
  return word
}

function tokens(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean)
}

/**
 * The icon whose words best match this text, or null.
 *
 * Longer phrases win ("sleeping bag" beats "bag"). Between phrases of the same
 * length the one furthest right wins, because in English the noun that says
 * what a thing is comes last: "dog harness" is a harness, "beach towel" is a
 * towel.
 */
export function matchGlyph(text: string): GlyphDef | null {
  const raw = tokens(text)
  if (raw.length === 0) return null
  const sing = raw.map(singular)
  for (let n = Math.min(MAX_PHRASE, raw.length); n >= 1; n--) {
    for (let start = raw.length - n; start >= 0; start--) {
      const a = raw.slice(start, start + n).join(' ')
      const hit = BY_WORD.get(a) ?? BY_WORD.get(sing.slice(start, start + n).join(' '))
      if (hit) return hit
    }
  }
  return null
}

/**
 * The icon for an item: its name first, then its category, then each tag,
 * then the plain box.
 */
export function iconFor(item: {
  name: string
  category?: string | null
  tags?: readonly string[] | null
}): GlyphDef {
  return matchGlyph(item.name)
    ?? (item.category ? matchGlyph(item.category) : null)
    ?? item.tags?.map(matchGlyph).find(Boolean)
    ?? FALLBACK_GLYPH
}
