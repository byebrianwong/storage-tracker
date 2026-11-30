import type { GlyphDef } from '../types'

const glyphs: GlyphDef[] = [
  {
    key: 'christmas-tree', label: 'Christmas tree',
    d: 'M12 2.5L16 7.5H14L18 12.5H15.5L20 18H4L8.5 12.5H6L10 7.5H8z M10.5 18v3.5h3V18',
    words: ['christmas tree', 'christmas', 'xmas', 'xmas tree', 'tree', 'holiday', 'artificial tree', 'tree skirt'],
  },
  {
    key: 'ornament', label: 'Ornament',
    d: 'M18.5 14.5a6.5 6.5 0 1 1-13 0a6.5 6.5 0 1 1 13 0 M10 8.3V6h4v2.3 M13.5 4.5a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0 M5.8 13c4 2 8.4 2 12.4 0',
    words: ['ornament', 'bauble', 'christmas decoration', 'holiday decoration', 'christmas ornament', 'tree topper', 'garland', 'wreath'],
  },
  {
    key: 'string-lights', label: 'String lights',
    d: 'M2 4c6 5 14 5 20 0 M6 6.5V8 M6 8c-1.8 2-1.8 5.5 0 5.5S7.8 10 6 8 M12 7.75V9.5 M12 9.5c-1.8 2-1.8 5.5 0 5.5s1.8-3.5 0-5.5 M18 6.5V8 M18 8c-1.8 2-1.8 5.5 0 5.5s1.8-3.5 0-5.5',
    words: ['string light', 'light', 'fairy light', 'christmas light', 'holiday light', 'twinkle light', 'icicle light'],
  },
  {
    key: 'gift', label: 'Gift',
    d: 'M3.5 8h17v4h-17z M5 12h14v9H5z M12 8v13 M12 8c-1-3-5-5-6-2.5S9 8 12 8 M12 8c1-3 5-5 6-2.5S15 8 12 8',
    words: ['gift', 'present', 'wrapped gift', 'gift box'],
  },
  {
    key: 'gift-bag', label: 'Gift bag',
    d: 'M5 9h14l-1 12H6z M9.5 9V7a2.5 2.5 0 0 1 5 0v2 M12 14c-1-1.5-3-1.5-3 0s2 1.5 3 0c1-1.5 3-1.5 3 0s-2 1.5-3 0',
    words: ['gift bag', 'party bag', 'goody bag'],
  },
  {
    key: 'wrapping-paper', label: 'Wrapping paper',
    d: 'M6 6.5h12a2 4.5 0 0 1 0 9H6 M6 6.5a2 4.5 0 0 0 0 9a2 4.5 0 0 0 0-9 M10.5 6.5l-2 9 M14.5 6.5l-2 9 M18 15.5h3.5v4h-4',
    words: ['wrapping paper', 'gift wrap', 'wrap', 'wrapping', 'ribbon', 'bow', 'gift tag', 'tissue paper'],
  },
  {
    key: 'pumpkin', label: 'Pumpkin',
    d: 'M12 7c-5 0-8.5 3-8.5 7s3.5 7 8.5 7 8.5-3 8.5-7-3.5-7-8.5-7z M12 7c-2.5 2-2.5 12 0 14 M12 7c2.5 2 2.5 12 0 14 M12 7V4.5L14 3',
    words: ['pumpkin', 'halloween', 'jack o lantern', 'autumn', 'fall decor', 'thanksgiving'],
  },
  {
    key: 'balloon', label: 'Balloon',
    d: 'M12 2.5a6 7 0 0 1 6 7c0 4-3 7-6 7s-6-3-6-7a6 7 0 0 1 6-7z M11 16.5h2l-1 1.5z M12 18c-1 1.5 1 2.5 0 4',
    words: ['balloon', 'party', 'party supply', 'party decoration', 'birthday', 'birthday decoration', 'streamer', 'confetti'],
  },
  {
    key: 'easter-egg', label: 'Easter egg',
    d: 'M12 2.5c3.5 0 6.5 6 6.5 11a6.5 6.5 0 0 1-13 0c0-5 3-11 6.5-11z M6 12l2 1.5 2-1.5 2 1.5 2-1.5 2 1.5 2-1.5',
    words: ['easter egg', 'easter', 'plastic egg', 'easter basket'],
  },
  {
    key: 'stocking', label: 'Stocking',
    d: 'M8 3h7v10h2.5a3.5 3.5 0 0 1 0 7H11a3 3 0 0 1-3-3z M8 6.5h7',
    words: ['stocking', 'christmas stocking'],
  },
]

export default glyphs
