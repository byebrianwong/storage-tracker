import type { GlyphDef } from '../types'

const glyphs: GlyphDef[] = [
  {
    key: 'hammer', label: 'Hammer',
    d: 'M4 3.5h11l4 2.5-4 1.5H4z M9.5 7.5h3V21a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1z',
    words: ['hammer', 'mallet', 'sledgehammer', 'claw hammer'],
  },
  {
    key: 'screwdriver', label: 'Screwdriver',
    d: 'M9 13h6v6.5a2.5 2.5 0 0 1-2.5 2.5h-1A2.5 2.5 0 0 1 9 19.5z M10 10h4v3h-4z M12 10V2.5 M11 16v3 M13 16v3',
    words: ['screwdriver', 'screwdriver set', 'bit set', 'hex key', 'allen key', 'allen wrench'],
  },
  {
    key: 'wrench', label: 'Wrench',
    d: 'M10.5 10.74A4.5 4.5 0 0 1 10 2.47V6.5h4V2.47a4.5 4.5 0 0 1-.5 8.27V19.5a1.5 1.5 0 0 1-3 0z',
    words: ['wrench', 'spanner', 'socket set', 'socket wrench', 'adjustable wrench'],
  },
  {
    key: 'pliers', label: 'Pliers',
    d: 'M11 2.5h2l.5 6.5h-3z M13.5 10.5a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0 M10.8 12L6 20.5a1 1 0 0 0 1.7 1l4.3-8 M13.2 12l4.8 8.5a1 1 0 0 1-1.7 1l-4.3-8',
    words: ['pliers', 'plier', 'wire cutter', 'vise grip', 'multitool', 'multi tool'],
  },
  {
    key: 'drill', label: 'Drill',
    d: 'M5 4h9a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M15 5.5h3v3h-3 M18 7h3.5 M7 10l.5 8 M11.5 10l-.5 8 M5 18h8.5v3H5z',
    words: ['drill', 'power drill', 'drill bit', 'impact driver', 'power tool', 'cordless drill'],
  },
  {
    key: 'saw', label: 'Saw',
    d: 'M9 5H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h4z M5.5 8.5H7v4H5.5z M9 6l12 6v3H9 M9 15l1 1.5 1-1.5 1 1.5 1-1.5 1 1.5 1-1.5 1 1.5 1-1.5 1 1.5 1-1.5 1 1.5 1-1.5',
    words: ['saw', 'hacksaw', 'handsaw', 'hand saw', 'circular saw', 'coping saw'],
  },
  {
    key: 'tape-measure', label: 'Tape measure',
    d: 'M6 4h8a3 3 0 0 1 3 3v10H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z M13 10.5a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M10 10.5h.01 M17 15h4v2h-4',
    words: ['tape measure', 'measuring tape', 'ruler', 'yardstick'],
  },
  {
    key: 'level', label: 'Level',
    d: 'M3 8.5h18a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z M8.5 10.5h7v3h-7z M13 12a1 1 0 1 1-2 0a1 1 0 1 1 2 0 M5 8.5v2 M19 8.5v2',
    words: ['level', 'spirit level', 'bubble level', 'laser level', 'stud finder'],
  },
  {
    key: 'toolbox', label: 'Toolbox',
    d: 'M3 8h18v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z M3 12.5h18 M9 8V5.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V8 M11 11.5h2v2.5h-2z',
    words: ['toolbox', 'tool box', 'tool', 'tool kit', 'toolkit', 'tool set', 'hardware'],
  },
  {
    key: 'screws', label: 'Screws and nails',
    d: 'M8 3h8l-1.5 3h-5z M10 6v11l2 4 2-4V6 M10 9.5l4-1 M10 12.5l4-1 M10 15.5l4-1',
    words: ['screw', 'nail', 'bolt', 'nut', 'wall anchor', 'fastener', 'nuts and bolts'],
  },
  {
    key: 'duct-tape', label: 'Tape',
    d: 'M18.5 11a7.5 7.5 0 1 1-15 0a7.5 7.5 0 1 1 15 0 M14.5 11a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0 M18.5 11v9.5l-1.25-1-1.25 1-1.25-1-1.25 1V18',
    words: ['duct tape', 'tape', 'masking tape', 'packing tape', 'electrical tape', 'scotch tape', 'painter tape'],
  },
  {
    key: 'glue', label: 'Glue',
    d: 'M8 10h8v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1z M9 10V8h6v2 M10.5 8L12 3l1.5 5 M8 14h8',
    words: ['glue', 'super glue', 'glue gun', 'hot glue', 'epoxy', 'adhesive', 'caulk', 'wood glue', 'glue stick'],
  },
  {
    key: 'paint-can', label: 'Paint can',
    d: 'M5 9h14v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z M4 7h16v2H4z M6 7c0-5 12-5 12 0 M9 11v3a1 1 0 0 0 2 0v-3',
    words: ['paint', 'paint can', 'primer', 'wood stain', 'varnish', 'spray paint', 'touch up paint'],
  },
  {
    key: 'paintbrush', label: 'Paintbrush',
    d: 'M8 9V5a3 3 0 0 1 3-3h2a3 3 0 0 1 3 3v4 M7.5 9h9v3h-9z M10.5 12h3l-.5 8a1 1 0 0 1-2 0z M12 5v4',
    words: ['paintbrush', 'paint brush'],
  },
  {
    key: 'paint-roller', label: 'Paint roller',
    d: 'M4 3h12a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M17 5.5h3v5h-8v3 M10.5 13.5h3v7a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1z',
    words: ['paint roller', 'roller', 'paint tray'],
  },
  {
    key: 'ladder', label: 'Ladder',
    d: 'M7 2.5v19 M17 2.5v19 M7 6.5h10 M7 12h10 M7 17.5h10',
    words: ['ladder', 'step ladder', 'stepladder', 'extension ladder'],
  },
  {
    key: 'flashlight', label: 'Flashlight',
    d: 'M4 9.5h9v5H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z M13 9.5L16 7v10l-3-2.5 M16 7h3v10h-3 M7 12h2.5 M21 10v4',
    words: ['flashlight', 'torch', 'headlamp', 'head lamp', 'work light'],
  },
  {
    key: 'extension-cord', label: 'Extension cord',
    d: 'M8.5 2.5v3 M12.5 2.5v3 M6.5 5.5h8v3a3 3 0 0 1-3 3h-2a3 3 0 0 1-3-3z M10.5 11.5v3a3 3 0 0 0 3 3h1.5 M15 14.5h5.5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H15z M17.5 17v2 M19.5 17v2',
    words: ['extension cord', 'extension cable', 'cord', 'power cord'],
  },
  {
    key: 'zip-tie', label: 'Zip tie',
    d: 'M13 10.5C9 5.5 2.5 6.5 2.5 12s6.5 6.5 10.5 1.5 M13 9.5h3.5v5H13z M16.5 12h5 M18 10.5v3 M20 10.5v3',
    words: ['zip tie', 'cable tie', 'twist tie', 'velcro strap'],
  },
  {
    key: 'fire-extinguisher', label: 'Fire extinguisher',
    d: 'M7 11a4 3 0 0 1 8 0v9a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1z M10 8V5.5h2V8 M8 3.5h6 M12 5.5h3a3 3 0 0 1 3 3V15 M17 15h2l-.5 2.5h-1z M7 14h8',
    words: ['fire extinguisher', 'extinguisher', 'fire blanket', 'smoke detector', 'smoke alarm'],
  },
  {
    key: 'rope', label: 'Rope',
    d: 'M12 12a1.5 1.5 0 0 1 3 0a3 3 0 0 1-6 0a4.5 4.5 0 0 1 9 0a6 6 0 0 1-12 0a7.5 7.5 0 0 1 15 0v8',
    words: ['rope', 'twine', 'bungee', 'bungee cord', 'paracord', 'string', 'tie down', 'ratchet strap', 'clothesline'],
  },
]

export default glyphs
