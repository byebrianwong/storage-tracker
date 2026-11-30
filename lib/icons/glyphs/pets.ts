import type { GlyphDef } from '../types'

const glyphs: GlyphDef[] = [
  {
    key: 'leash', label: 'Leash',
    d: 'M9 5.5a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M7.5 8c2 6 6 8 10.5 8.5 M18 15h2.5v4a1.5 1.5 0 0 1-3 0z',
    words: ['leash', 'dog leash', 'retractable leash', 'dog', 'puppy', 'pet', 'pet supply', 'poop bag'],
  },
  {
    key: 'pet-bowl', label: 'Pet bowl',
    d: 'M2.5 12.5h19 M4 12.5l1.5 7h13l1.5-7 M5.5 12.5c1-2 3-3 6.5-3s5.5 1 6.5 3',
    words: ['pet bowl', 'dog bowl', 'cat bowl', 'water bowl', 'food bowl', 'travel bowl', 'dog dish', 'pet dish', 'pet feeder', 'pet fountain'],
  },
  {
    key: 'pet-food', label: 'Pet food',
    d: 'M6 5.5h12l1 15.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z M6 5.5L7 3h10l1 2.5 M10 12.5h4a1 1 0 1 1 1 1 1 1 0 1 1-1 1h-4a1 1 0 1 1-1-1 1 1 0 1 1 1-1z',
    words: ['pet food', 'dog food', 'cat food', 'kibble', 'treat', 'dog treat', 'cat treat', 'pet treat', 'bird seed', 'fish food'],
  },
  {
    key: 'bone', label: 'Bone',
    d: 'M7 10.5h10a1.75 1.75 0 1 1 2.5 1.5 1.75 1.75 0 1 1-2.5 1.5H7a1.75 1.75 0 1 1-2.5-1.5A1.75 1.75 0 1 1 7 10.5z',
    words: ['bone', 'dog bone', 'chew', 'chew toy', 'dog toy', 'pet toy', 'cat toy', 'rawhide', 'squeaky toy'],
  },
  {
    key: 'litter', label: 'Cat litter',
    d: 'M3 11h18l-1.5 8.5a1 1 0 0 1-1 .8h-13a1 1 0 0 1-1-.8z M7 11c1-1.5 2-2 3-2s2 1 3 1 2-1 3-1 1.5.5 2 2 M18.5 2.5L17 5.5 M14.5 5h4.5l-1 3.5h-3z',
    words: ['litter', 'cat litter', 'kitty litter', 'litter box', 'litter scoop', 'cat'],
  },
  {
    key: 'pet-bed', label: 'Pet bed',
    d: 'M2.5 14a9.5 5 0 0 1 19 0v2a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2z M6 14.5c0-1.5 2.5-2.5 6-2.5s6 1 6 2.5',
    words: ['pet bed', 'dog bed', 'cat bed', 'dog crate', 'kennel', 'pet carrier', 'carrier', 'cat tree', 'dog blanket'],
  },
  {
    key: 'collar', label: 'Collar',
    d: 'M20 9a8 4 0 1 1-16 0a8 4 0 1 1 16 0 M18.5 9.5a6.5 2.5 0 0 1-13 0 M12 13v2 M14.5 17.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0',
    words: ['collar', 'dog collar', 'cat collar', 'pet tag', 'dog tag'],
  },
  {
    key: 'harness', label: 'Harness',
    d: 'M8 4.5c1 1.5 2.4 2.5 4 2.5s3-1 4-2.5l3.5 4.5-2.5 2v8a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 19v-8L4.5 9z M7 14h10 M10.5 13h3v2h-3z M10.75 7a1.25 1.25 0 0 0 2.5 0',
    words: ['harness', 'dog harness', 'cat harness', 'muzzle'],
  },
]

export default glyphs
