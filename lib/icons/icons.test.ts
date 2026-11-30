import { describe, expect, it } from 'vitest'
import { GLYPHS, iconFor, matchGlyph, singular } from './index'

describe('icon table', () => {
  it('has unique keys', () => {
    const keys = GLYPHS.map((g) => g.key)
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([])
  })

  it('gives each word to one icon only', () => {
    const owner = new Map<string, string>()
    const clashes: string[] = []
    for (const g of GLYPHS) for (const w of g.words) {
      const prev = owner.get(w)
      if (prev && prev !== g.key) clashes.push(`${w}: ${prev} and ${g.key}`)
      owner.set(w, g.key)
    }
    expect(clashes).toEqual([])
  })

  it('uses lowercase words of one to three plain words', () => {
    const bad = GLYPHS.flatMap((g) => g.words.filter((w) =>
      !/^[a-z0-9]+( [a-z0-9]+){0,2}$/.test(w)).map((w) => `${g.key}: "${w}"`))
    expect(bad).toEqual([])
  })

  it('has path data made only of path commands and numbers', () => {
    const bad = GLYPHS.filter((g) => !/^[MmLlHhVvCcSsQqTtAaZz0-9.,\s-]+$/.test(g.d) || !/^\s*M/.test(g.d))
    expect(bad.map((g) => g.key)).toEqual([])
  })

  it('matches every icon by its own first word', () => {
    const wrong = GLYPHS.filter((g) => g.words.length > 0 && matchGlyph(g.words[0])?.key !== g.key)
    expect(wrong.map((g) => g.key)).toEqual([])
  })
})

describe('singular', () => {
  it.each([
    ['gloves', 'glove'], ['batteries', 'battery'], ['boxes', 'box'], ['brushes', 'brush'],
    ['glass', 'glass'], ['dress', 'dress'], ['cactus', 'cactus'], ['bus', 'bus'],
  ])('%s -> %s', (word, expected) => {
    expect(singular(word)).toBe(expected)
  })
})

describe('iconFor', () => {
  it('falls back to the plain box', () => {
    expect(iconFor({ name: 'zzqx' }).key).toBe('box')
  })
})

/** Item names from the demo data and the icon each should get. */
describe('icons for real item names', () => {
  it.each([
    ['Puffer jackets', 'jacket'], ['Guest coats', 'jacket'], ['Snow gloves', 'glove'],
    ['Sun hats', 'sun-hat'], ['Beach towels', 'towel'], ['Bath towels', 'towel'],
    ['Collapsible cooler', 'cooler'], ['Spare leash', 'leash'], ['Dog life vest', 'life-vest'],
    ['Dog harness', 'harness'], ['Tote bags', 'tote-bag'], ['Vacuum', 'vacuum'],
    ['Rain boots', 'boot'], ['Hiking boots', 'boot'], ['Spare duvet', 'duvet'],
    ['Flannel sheet set', 'sheet-set'], ['Packing cubes', 'packing-cube'],
    ['Tax folders 2019 to 2024', 'folder'], ['Passports', 'passport'],
    ['Folded sweaters', 'sweater'], ['Gift bags', 'gift-bag'], ['Extra pillows', 'pillow'],
    ['Yoga mats', 'yoga-mat'], ['Resistance bands', 'resistance-band'],
    ['First aid kit', 'first-aid'], ['Thermometer', 'thermometer'],
    ['Toilet paper bulk', 'toilet-paper'], ['Tissue boxes', 'tissue-box'],
    ['USB C cables', 'cable'], ['Old chargers', 'charger'], ['Warranty binder', 'binder'],
    ['Board games', 'board-game'], ['Notebooks', 'notebook'], ['Power strips', 'power-strip'],
    ['Remote batteries', 'battery'], ['Mason jars', 'jar'], ['Thermoses', 'thermos'],
    ['Pasta', 'pasta'], ['Flour', 'flour-sack'], ['Paper towels', 'paper-towel'],
    ['Trash bags', 'trash-bag'], ['Sleeping bags', 'sleeping-bag'], ['Camp stove', 'camp-stove'],
    ['Hand trowel', 'trowel'], ['Potting soil', 'soil-bag'], ['Wine glasses', 'wine-glass'],
    ['Reading glasses', 'glasses'], ['AA batteries', 'battery'], ['Christmas lights', 'string-lights'],
  ])('%s -> %s', (name, key) => {
    expect(iconFor({ name }).key).toBe(key)
  })

  it('uses the category when the name says nothing', () => {
    expect(iconFor({ name: 'Misc', category: 'Camping' }).key).toBe('tent')
  })
})
