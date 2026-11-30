import type { GlyphDef } from '../types'

const glyphs: GlyphDef[] = [
  {
    key: 'tent', label: 'Tent',
    d: 'M3 20L12 4l9 16 M2 20h20 M12 11l-3.5 9 M12 11l3.5 9',
    words: ['tent', 'camping', 'camp', 'tarp', 'canopy', 'tent stake', 'tent pole', 'camping gear'],
  },
  {
    key: 'sleeping-bag', label: 'Sleeping bag',
    d: 'M12 2.5a5.5 5 0 0 1 5.5 5L16 19.5a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2L6.5 7.5a5.5 5 0 0 1 5.5-5z M14.5 7.5a2.5 2 0 1 1-5 0a2.5 2 0 1 1 5 0 M7.5 12.5h9',
    words: ['sleeping bag', 'sleeping pad', 'sleep pad', 'bivy'],
  },
  {
    key: 'backpack', label: 'Backpack',
    d: 'M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6 M6 6h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z M8 21v-5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v5 M4 11h16',
    words: ['backpack', 'rucksack', 'daypack', 'knapsack', 'hiking pack', 'book bag', 'bookbag', 'school bag'],
  },
  {
    key: 'camp-stove', label: 'Camp stove',
    d: 'M3.5 14.5h17v5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z M5 14.5V12h14v2.5 M12 3c2 2.2 3 3.8 3 5.2a3 3 0 0 1-6 0c0-1.4 1-3 3-5.2z M7.5 17.5h.01 M16.5 17.5h.01',
    words: ['camp stove', 'camping stove', 'stove', 'propane', 'gas canister', 'fuel canister', 'burner', 'butane'],
  },
  {
    key: 'lantern', label: 'Lantern',
    d: 'M9 5a3 3 0 0 1 6 0 M8 6.5h8l-1-1.5H9z M9 6.5v11 M15 6.5v11 M12 10c1 1 1.5 2 1.5 2.7a1.5 1.5 0 0 1-3 0c0-.7.5-1.7 1.5-2.7z M7.5 17.5h9v3h-9z',
    words: ['lantern', 'camping lantern', 'camp lantern'],
  },
  {
    key: 'fishing-rod', label: 'Fishing rod',
    d: 'M3 21L18.5 3.5 M18.5 3.5V15 M18.5 15v1.5a1.5 1.5 0 0 1-3 0V16 M9.5 18.5a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0',
    words: ['fishing rod', 'fishing pole', 'fishing', 'tackle', 'tackle box', 'lure', 'reel', 'fishing reel'],
  },
  {
    key: 'bicycle', label: 'Bicycle',
    d: 'M9.5 16.5a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0 M21.5 16.5a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0 M6 16.5h6l4-7H9.5z M9.5 9.5L12 16.5 M16 9.5l2 7 M9.5 9.5L9 7.5 M8 7.5h2.5 M16 9.5L15 6.5h2',
    words: ['bicycle', 'bike', 'bike pump', 'cycling', 'bike light', 'bike rack'],
  },
  {
    key: 'helmet', label: 'Helmet',
    d: 'M3 16a9 9 0 0 1 18 0z M10 7.5l1 5 M15 8.5l-1.5 4 M7 16l3 4h3',
    words: ['helmet', 'bike helmet', 'bicycle helmet', 'hard hat', 'ski helmet', 'climbing helmet'],
  },
  {
    key: 'soccer-ball', label: 'Ball',
    d: 'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0 M12 8l3.5 2.5-1.3 4H9.8l-1.3-4z M12 8V3 M15.5 10.5l4.8-1.5 M14.2 14.5l2.8 4 M9.8 14.5l-2.8 4 M8.5 10.5L3.7 9',
    words: ['soccer ball', 'ball', 'soccer', 'sports', 'sport', 'kickball', 'volleyball', 'sports equipment', 'sports gear'],
  },
  {
    key: 'basketball', label: 'Basketball',
    d: 'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0 M3 12h18 M12 3v18 M6 4.8c3 4 3 10.4 0 14.4 M18 4.8c-3 4-3 10.4 0 14.4',
    words: ['basketball', 'basketball hoop'],
  },
  {
    key: 'football', label: 'Football',
    d: 'M3 12c3-6 15-6 18 0c-3 6-15 6-18 0z M9 12h6 M10 10.5v3 M12 10.5v3 M14 10.5v3',
    words: ['football', 'rugby', 'rugby ball', 'american football'],
  },
  {
    key: 'baseball-bat', label: 'Baseball bat',
    d: 'M5 18L11.6 9.6L17.1 4.1A2 2 0 0 1 19.9 6.9L14.4 12.4L6 19z M4 18l2 2 M8.5 6a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0',
    words: ['baseball bat', 'bat', 'baseball', 'softball', 'baseball glove', 'baseball mitt'],
  },
  {
    key: 'tennis-racket', label: 'Tennis racket',
    d: 'M17 8a5 6 0 1 1-10 0a5 6 0 1 1 10 0 M12 14v7.5 M10.5 14l1.5 2 1.5-2 M9 6h6 M9 10h6 M10 3.5v9 M14 3.5v9',
    words: ['tennis racket', 'racket', 'racquet', 'tennis', 'tennis ball', 'badminton', 'pickleball', 'ping pong', 'table tennis', 'shuttlecock'],
  },
  {
    key: 'golf-club', label: 'Golf club',
    d: 'M17.5 2.5L9 18 M9 18c0 2-1 3-3 3H4a1.5 1.5 0 0 1-1.5-1.5C2.5 18.5 3.3 18 4 18z M20 17.5a2 2 0 1 1-4 0a2 2 0 1 1 4 0 M18 19.5v2',
    words: ['golf club', 'golf', 'golf ball', 'golf bag', 'putter'],
  },
  {
    key: 'ski', label: 'Skis',
    d: 'M4 20L17 5.5a1.8 1.8 0 0 1 2.5 2.5 M20 20L7 5.5a1.8 1.8 0 0 0-2.5 2.5 M7.3 14.8l1.5 1.4 M16.7 14.8l-1.5 1.4',
    words: ['ski', 'skis', 'snowboard', 'ski pole', 'ski boot', 'skiing', 'snowshoe'],
  },
  {
    key: 'skateboard', label: 'Skateboard',
    d: 'M2 11c1 1.5 2 2 3.5 2h13c1.5 0 2.5-.5 3.5-2 M8.5 16.5a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0 M18.5 16.5a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0 M7 13v2 M17 13v2',
    words: ['skateboard', 'longboard', 'skate', 'roller skate', 'rollerblade', 'inline skate', 'ice skate'],
  },
  {
    key: 'yoga-mat', label: 'Yoga mat',
    d: 'M5 7.5h11 M5 16.5h11 M5 7.5a2 4.5 0 0 0 0 9 M20.5 12a4.5 4.5 0 1 1-9 0a4.5 4.5 0 1 1 9 0 M16 12a1 1 0 0 1 2 0a2 2 0 0 1-4 0a3 3 0 0 1 6 0 M8.5 7.5v9',
    words: ['yoga mat', 'yoga', 'exercise mat', 'gym mat', 'foam roller', 'camping mat', 'pilates', 'yoga block'],
  },
  {
    key: 'dumbbell', label: 'Dumbbell',
    d: 'M4 6h3v12H4z M2 9h2v6H2z M17 6h3v12h-3z M20 9h2v6h-2z M7 12h10',
    words: ['dumbbell', 'weight', 'kettlebell', 'barbell', 'free weight', 'exercise', 'workout', 'fitness', 'gym', 'ankle weight'],
  },
  {
    key: 'resistance-band', label: 'Resistance band',
    d: 'M7 7h10a5 5 0 0 1 0 10H7A5 5 0 0 1 7 7z M7 9.5h10a2.5 2.5 0 0 1 0 5H7a2.5 2.5 0 0 1 0-5z',
    words: ['resistance band', 'exercise band', 'workout band', 'loop band', 'elastic band', 'theraband'],
  },
  {
    key: 'goggles', label: 'Goggles',
    d: 'M4 8h16a2 2 0 0 1 2 2v3a3 3 0 0 1-3 3h-3.5l-2-2h-3l-2 2H5a3 3 0 0 1-3-3v-3a2 2 0 0 1 2-2z',
    words: ['goggles', 'goggle', 'swim goggles', 'ski goggles', 'snorkel', 'dive mask', 'swim mask', 'snorkel mask'],
  },
  {
    key: 'paddle', label: 'Paddle',
    d: 'M8.3 15.7L15.7 8.3 M15.7 8.3A4 2 -45 1 1 21.3 2.7A4 2 -45 1 1 15.7 8.3z M8.3 15.7A4 2 -45 1 1 2.7 21.3A4 2 -45 1 1 8.3 15.7z',
    words: ['paddle', 'kayak', 'canoe', 'oar', 'paddleboard', 'paddle board'],
  },
  {
    key: 'life-vest', label: 'Life vest',
    d: 'M9.5 3L11 8v13H4.5a1 1 0 0 1-1-1V8.5L6 3.5z M14.5 3L13 8v13h6.5a1 1 0 0 0 1-1V8.5L18 3.5z M11 13.5h2 M11 17.5h2',
    words: ['life vest', 'life jacket', 'pfd', 'flotation device', 'swim vest'],
  },
  {
    key: 'binoculars', label: 'Binoculars',
    d: 'M10 16.5a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0 M21 16.5a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0 M3 16.5V8.5L4.5 7h4L10 8.5v8 M14 16.5V8.5L15.5 7h4L21 8.5v8 M5 7V4.5h3V7 M16 7V4.5h3V7 M10 11h4',
    words: ['binoculars', 'binocular', 'telescope', 'monocular', 'opera glasses'],
  },
  {
    key: 'sunscreen', label: 'Sunscreen',
    d: 'M7 3h10 M7.5 3l1 15h7l1-15 M9 18h6v3H9z M13.5 10.5a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0',
    words: ['sunscreen', 'sunblock', 'sun cream', 'sun lotion', 'spf', 'insect repellent', 'bug spray', 'bug repellent', 'after sun', 'aloe'],
  },
]

export default glyphs
