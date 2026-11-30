import type { GlyphDef } from '../types'

const glyphs: GlyphDef[] = [
  {
    key: 'guitar', label: 'Guitar',
    d: 'M12 8.3a3.2 3.2 0 0 0-3.2 3.2c0 1 .4 1.8 1 2.4A4.2 4.2 0 1 0 14.2 13.9c.6-.6 1-1.4 1-2.4A3.2 3.2 0 0 0 12 8.3z M12 8.3V2.5 M11 2.5h2 M13.5 15.5a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0 M10.5 19h3',
    words: ['guitar', 'ukulele', 'bass guitar', 'banjo', 'violin', 'mandolin', 'instrument', 'musical instrument', 'music', 'guitar case'],
  },
  {
    key: 'piano-keys', label: 'Piano',
    d: 'M3 5.5h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1z M7 12.5v6 M12 12.5v6 M17 12.5v6 M5.75 5.5v7h2.5v-7 M10.75 5.5v7h2.5v-7 M15.75 5.5v7h2.5v-7',
    words: ['piano', 'digital piano', 'music keyboard', 'synth', 'synthesizer', 'keytar', 'sheet music', 'melodica'],
  },
  {
    key: 'vinyl-record', label: 'Vinyl record',
    d: 'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0 M15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M12 12h.01 M18 12a6 6 0 0 0-6-6 M6 12a6 6 0 0 0 6 6',
    words: ['vinyl record', 'vinyl', 'lp', 'record album', 'record player', 'turntable'],
  },
  {
    key: 'disc', label: 'Disc',
    d: 'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0 M14 12a2 2 0 1 1-4 0a2 2 0 1 1 4 0 M7 12a5 5 0 0 1 5-5',
    words: ['disc', 'disk', 'cd', 'dvd', 'blu ray', 'bluray', 'movie', 'cassette', 'vhs', 'video tape'],
  },
  {
    key: 'yarn', label: 'Yarn',
    d: 'M19 11a7 7 0 1 1-14 0a7 7 0 1 1 14 0 M6 8c3 1 8.5 4 10.5 8.5 M5.2 12.5c3 0 7 2 8.3 5.3 M9 4.7c3 2 7 5.5 9.5 8.5 M7.5 16.5c-1.5 2-3 3.5-5 4',
    words: ['yarn', 'knitting', 'knitting supply', 'knitting needle', 'wool', 'crochet', 'skein'],
  },
  {
    key: 'sewing', label: 'Thread',
    d: 'M6 3h12v2.5H6z M6 18.5h12V21H6z M8 5.5v13 M16 5.5v13 M8 9.5l8-2 M8 13l8-2 M8 16.5l8-2',
    words: ['sewing', 'sewing kit', 'thread', 'spool', 'needle', 'fabric', 'pin cushion', 'embroidery', 'button', 'quilting'],
  },
  {
    key: 'sewing-machine', label: 'Sewing machine',
    d: 'M3 16.5h18v3H3z M20 16.5V6a1 1 0 0 0-1-1H6a2 2 0 0 0-2 2v2a1 1 0 0 0 1 1h10v6.5 M7 10v3.5 M6 13.5h2 M17.5 8h.01',
    words: ['sewing machine', 'serger'],
  },
  {
    key: 'paint-palette', label: 'Art supplies',
    d: 'M12 3a9 9 0 0 0 0 18c1 0 1.5-.8 1.5-1.5 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4.1-4-7.5-9-7.5z M8.25 11a.75.75 0 1 1-1.5 0a.75.75 0 1 1 1.5 0 M10.25 7a.75.75 0 1 1-1.5 0a.75.75 0 1 1 1.5 0 M14.75 6.5a.75.75 0 1 1-1.5 0a.75.75 0 1 1 1.5 0 M17.75 10a.75.75 0 1 1-1.5 0a.75.75 0 1 1 1.5 0',
    words: ['paint palette', 'palette', 'art supply', 'art', 'craft', 'craft supply', 'canvas', 'easel', 'acrylic paint', 'watercolor', 'oil paint', 'paint set'],
  },
  {
    key: 'film-roll', label: 'Film',
    d: 'M5 6h7v13H5z M6.5 4h4v2h-4z M12 8h8.5v8H12 M14.5 8v1.5 M17.5 8v1.5 M14.5 14.5V16 M17.5 14.5V16',
    words: ['film roll', 'film', 'camera film', '35mm', 'film canister'],
  },
]

export default glyphs
