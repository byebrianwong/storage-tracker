import type { GlyphDef } from '../types'

const glyphs: GlyphDef[] = [
  {
    key: 'potted-plant', label: 'Potted plant',
    d: 'M5.5 13h13v2.5h-13z M6.5 15.5l1 6h9l1-6 M12 13V7 M12 9.5c-1-3-4-4-6.5-3.5.5 2.5 3 4 6.5 3.5z M12 7c.5-2.5 3-4.5 6-4.5 0 3-2.5 5-6 4.5z',
    words: ['potted plant', 'plant', 'houseplant', 'garden', 'gardening', 'succulent', 'cactus', 'planter', 'flower pot', 'plant pot', 'flower', 'fake plant', 'artificial plant'],
  },
  {
    key: 'watering-can', label: 'Watering can',
    d: 'M5 9.5h10V18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z M15 14l5-6 M18.8 6.8l2.4 2.4 M6.5 9.5V7a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2.5',
    words: ['watering can', 'watering', 'plant mister', 'mister'],
  },
  {
    key: 'trowel', label: 'Trowel',
    d: 'M10.5 2.5h3v6h-3z M12 8.5v3 M7 11.5h10c0 4-2 8-5 10-3-2-5-6-5-10z',
    words: ['trowel', 'garden trowel', 'hand trowel', 'spade', 'shovel', 'snow shovel', 'garden tool', 'hand shovel'],
  },
  {
    key: 'rake', label: 'Rake',
    d: 'M12 2.5v12 M5 14.5h14 M6 14.5v5 M9 14.5v5 M12 14.5v5 M15 14.5v5 M18 14.5v5',
    words: ['rake', 'leaf rake', 'hoe', 'garden fork', 'pitchfork', 'cultivator'],
  },
  {
    key: 'hose', label: 'Hose',
    d: 'M15.5 12a6.5 6.5 0 1 1-13 0a6.5 6.5 0 1 1 13 0 M12.5 12a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0 M9 18.5h6.5a3 3 0 0 0 3-3V9 M17 9h3l-.5-4h-2z',
    words: ['hose', 'garden hose', 'hose reel', 'sprinkler', 'nozzle', 'hose nozzle', 'spray nozzle'],
  },
  {
    key: 'seed-packet', label: 'Seed packet',
    d: 'M6 2.5h12v19H6z M6 6h12 M12 18v-5 M12 13c-2 0-3.5-1.5-3.5-3.5 2 0 3.5 1.5 3.5 3.5z M12 14.5c2 0 3.5-1.5 3.5-3.5-2 0-3.5 1.5-3.5 3.5z',
    words: ['seed', 'seed packet', 'flower bulb', 'seedling', 'grass seed'],
  },
  {
    key: 'pruners', label: 'Pruners',
    d: 'M12 11L9 3.5c2-.5 4 .5 4.5 2.5z M12 11l3.5-7c1 1.5 1 3.5 0 5z M11 12l-5 8.5a1.5 1.5 0 0 0 2.5 1L12.5 13.5 M13 12l5 8.5a1.5 1.5 0 0 1-2.5 1L11.5 13.5 M10 15.5c1 1 3 1 4 0',
    words: ['pruners', 'pruner', 'pruning shears', 'garden shears', 'hedge shears', 'secateurs', 'loppers', 'lopper', 'garden clippers', 'hedge trimmer'],
  },
  {
    key: 'soil-bag', label: 'Soil bag',
    d: 'M6 5.5h12l1 15.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z M6 5.5L7 3h10l1 2.5 M12 16c-2 0-3-1.5-3-3.5 2 0 3 1.5 3 3.5z M12 16c2 0 3-1.5 3-3.5-2 0-3 1.5-3 3.5z M12 16v2',
    words: ['soil', 'potting soil', 'potting mix', 'dirt', 'mulch', 'fertilizer', 'compost', 'plant food'],
  },
  {
    key: 'lawn-mower', label: 'Lawn mower',
    d: 'M3 12.5h12a2 2 0 0 1 2 2V17H3z M15 12.5L19 4h2.5 M8 19a2 2 0 1 1-4 0a2 2 0 1 1 4 0 M16.5 19a2 2 0 1 1-4 0a2 2 0 1 1 4 0 M6 12.5a3 3 0 0 1 6 0',
    words: ['lawn mower', 'mower', 'lawnmower', 'weed eater', 'weed whacker', 'string trimmer', 'leaf blower', 'blower', 'edger'],
  },
]

export default glyphs
