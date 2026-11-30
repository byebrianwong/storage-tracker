import type { GlyphDef } from '../types'

const glyphs: GlyphDef[] = [
  {
    key: 'document', label: 'Document',
    d: 'M14 2.5H6.5A1.5 1.5 0 0 0 5 4v16a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 20V7.5z M14 2.5v5h5 M8.5 12h7 M8.5 15h7 M8.5 18h4',
    words: ['document', 'doc', 'paper', 'paperwork', 'receipt', 'tax', 'tax return', 'form', 'certificate', 'birth certificate', 'contract', 'deed', 'title', 'record', 'statement', 'invoice', 'will', 'warranty', 'insurance', 'lease', 'report'],
  },
  {
    key: 'folder', label: 'Folder',
    d: 'M3 6a1.5 1.5 0 0 1 1.5-1.5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z',
    words: ['folder', 'file', 'file folder', 'accordion folder', 'portfolio', 'filing'],
  },
  {
    key: 'binder', label: 'Binder',
    d: 'M6 2.5h12a1 1 0 0 1 1 1v17a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1z M8.5 2.5v19 M7 7h3 M7 12h3 M7 17h3 M12 6.5h4.5v3H12z',
    words: ['binder', 'ring binder', '3 ring binder'],
  },
  {
    key: 'envelope', label: 'Envelope',
    d: 'M3 5.5h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1z M2.5 6.5L12 13l9.5-6.5',
    words: ['envelope', 'letter', 'mail', 'card', 'greeting card', 'christmas card', 'postcard', 'stamp', 'stationery'],
  },
  {
    key: 'notebook', label: 'Notebook',
    d: 'M6 2.5h12a1 1 0 0 1 1 1v17a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1z M3.5 6.5h3 M3.5 10.5h3 M3.5 14.5h3 M3.5 18.5h3 M9.5 7h6 M9.5 10.5h6',
    words: ['notebook', 'journal', 'notepad', 'diary', 'planner', 'sketchbook', 'sketch book', 'composition book', 'legal pad', 'sticky note', 'post it'],
  },
  {
    key: 'pen', label: 'Pen',
    d: 'M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4.5 1.5L5 15z M14.5 5.5l3 3',
    words: ['pen', 'marker', 'highlighter', 'sharpie', 'ballpoint'],
  },
  {
    key: 'pencil', label: 'Pencil',
    d: 'M9 2.5h6v3H9z M9 5.5h6V16l-3 5.5L9 16z M9 16h6 M12 5.5V16',
    words: ['pencil', 'mechanical pencil', 'eraser', 'pencil case', 'pencil sharpener'],
  },
  {
    key: 'scissors', label: 'Scissors',
    d: 'M9 6.5a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M9 17.5a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M8.3 8.6L20 18 M8.3 15.4L20 6',
    words: ['scissors', 'scissor', 'shears', 'shear', 'box cutter', 'utility knife', 'craft knife'],
  },
  {
    key: 'stapler', label: 'Stapler',
    d: 'M3 18h18v2.5H3z M4 14h15.5a1.5 1.5 0 0 0 1.5-1.5v-1A3.5 3.5 0 0 0 17.5 8H6a2 2 0 0 0-2 2z M5.5 14v4',
    words: ['stapler', 'staple', 'hole punch', 'staple remover'],
  },
  {
    key: 'paper-clip', label: 'Paper clip',
    d: 'M8.5 8v9a3.5 3.5 0 0 0 7 0V5.5a2.5 2.5 0 0 0-5 0V16a1 1 0 0 0 2 0V8',
    words: ['paper clip', 'paperclip', 'clip', 'binder clip', 'office supply', 'rubber band', 'push pin', 'thumbtack'],
  },
  {
    key: 'calculator', label: 'Calculator',
    d: 'M6 2.5h12a1 1 0 0 1 1 1v17a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1z M8 5.5h8v3H8z M8.5 12h.01 M12 12h.01 M15.5 12h.01 M8.5 15.25h.01 M12 15.25h.01 M15.5 15.25h.01 M8.5 18.5h.01 M12 18.5h.01 M15.5 18.5h.01',
    words: ['calculator'],
  },
  {
    key: 'passport', label: 'Passport',
    d: 'M6 2.5h12a1 1 0 0 1 1 1v17a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1z M15 10a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M9 10h6 M12 7c-1.2 1-1.2 5 0 6 M12 7c1.2 1 1.2 5 0 6 M9.5 17h5',
    words: ['passport', 'travel document', 'passport holder'],
  },
  {
    key: 'id-card', label: 'ID card',
    d: 'M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M10 10.5a2 2 0 1 1-4 0a2 2 0 1 1 4 0 M5 16a3 3 0 0 1 6 0 M14 10h4.5 M14 13.5h4.5',
    words: ['id card', 'id', 'credit card', 'debit card', 'gift card', 'license', 'driver license', 'drivers license', 'social security card', 'membership card', 'business card', 'library card', 'badge'],
  },
  {
    key: 'book', label: 'Book',
    d: 'M4 19.5V5a2.5 2.5 0 0 1 2.5-2.5H20v15H6.5A2.5 2.5 0 0 0 4 19.5z M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-4.5',
    words: ['book', 'novel', 'cookbook', 'manual', 'guide', 'textbook', 'paperback', 'hardcover', 'comic', 'comic book', 'magazine', 'catalog', 'atlas', 'dictionary'],
  },
  {
    key: 'photo', label: 'Photo',
    d: 'M4 3.5h16a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z M3 16.5l5-5 5 5 2.5-2.5 5.5 5.5 M17.5 8.5a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0',
    words: ['photo', 'photograph', 'photo print', 'print', 'negative', 'slide', 'polaroid', 'snapshot'],
  },
  {
    key: 'photo-album', label: 'Photo album',
    d: 'M5 2.5h14a1 1 0 0 1 1 1v17a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1z M7.5 2.5v19 M10.5 7.5h6v6.5h-6z M10.5 12.5l2-2 1.5 1.5 1-1 1.5 1.5',
    words: ['photo album', 'album', 'scrapbook', 'yearbook', 'photo book'],
  },
  {
    key: 'cash', label: 'Cash',
    d: 'M3 6h18a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z M14.5 12a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0 M5.5 9.5h.01 M18.5 14.5h.01',
    words: ['cash', 'money', 'coin', 'currency', 'banknote', 'dollar', 'foreign currency'],
  },
]

export default glyphs
