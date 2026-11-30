/**
 * One item icon.
 *
 * Every icon is a single SVG path on a 24 by 24 grid. The renderer draws it as
 * a 1.5 wide stroke with round caps and joins, and no fill, in the current text
 * colour. Keeping the format this small means an icon can be drawn as a plain
 * <svg> in the item list or as a <path> inside the elevation SVG.
 */
export type GlyphDef = {
  /** Stable id, kebab case. Never shown to people. */
  key: string
  /** Short human name, used as the accessible title. */
  label: string
  /** SVG path data on a 24 by 24 grid. Keep content inside 2..22. */
  d: string
  /**
   * Words in an item name that should pick this icon. Lowercase, singular
   * nouns ("glove", not "gloves"). Phrases of two or three words are allowed
   * and beat single words. A word may belong to only one icon.
   */
  words: string[]
}
