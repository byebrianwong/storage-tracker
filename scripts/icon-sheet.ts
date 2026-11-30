/**
 * Writes a contact sheet of every item icon to an HTML file, for checking the
 * drawings by eye. Each icon appears large, at list size, and with its key.
 *
 *   pnpm tsx scripts/icon-sheet.ts /path/to/sheet.html [glyph-file-name ...]
 *
 * Pass glyph file names (for example "clothing") to show only those groups.
 * Screenshot it with:
 *
 *   pnpm exec playwright screenshot --full-page file:///path/to/sheet.html out.png
 */
import { writeFileSync } from 'node:fs'
import { GLYPHS, GLYPH_GROUPS } from '../lib/icons'

const out = process.argv[2]
if (!out) throw new Error('Give an output path')
const only = process.argv.slice(3)
const shown = only.length ? only.flatMap((name) => GLYPH_GROUPS[name] ?? []) : GLYPHS

const cell = (d: string, size: number) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
  `stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`

const html = `<!doctype html><meta charset="utf-8"><style>
body{font:11px ui-monospace,monospace;margin:16px;background:#fff;color:#16232E}
.grid{display:grid;grid-template-columns:repeat(10,1fr);gap:8px}
.c{border:1px solid #dde;padding:6px;display:flex;flex-direction:column;align-items:center;gap:4px}
.big{background:repeating-linear-gradient(0deg,#f3f5f8 0 1px,transparent 1px 4px),repeating-linear-gradient(90deg,#f3f5f8 0 1px,transparent 1px 4px)}
.k{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
</style><p>${shown.length} icons</p><div class="grid">${shown.map((g) =>
  `<div class="c"><div class="big">${cell(g.d, 72)}</div>${cell(g.d, 18)}<span class="k">${g.key}</span></div>`,
).join('')}</div>`

writeFileSync(out, html)
console.log(`Wrote ${shown.length} icons to ${out}`)
