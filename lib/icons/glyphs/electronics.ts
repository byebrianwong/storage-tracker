import type { GlyphDef } from '../types'

const glyphs: GlyphDef[] = [
  {
    key: 'cable', label: 'Cable',
    d: 'M3.5 2.5h3v4h-3z M5 6.5v4a3 3 0 0 0 3 3h8a3 3 0 0 1 3 3v1 M17.5 17.5h3v4h-3z',
    words: ['cable', 'usb cable', 'usb c cable', 'usb', 'hdmi', 'hdmi cable', 'wire', 'ethernet', 'ethernet cable', 'lightning cable', 'aux cable', 'cabling'],
  },
  {
    key: 'charger', label: 'Charger',
    d: 'M9 2v3 M15 2v3 M6 5h12v8a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z M12.5 7.5l-2 3h3l-2 3 M12 16v6',
    words: ['charger', 'charging cable', 'power adapter', 'adapter', 'plug', 'wall charger', 'charging brick', 'power supply'],
  },
  {
    key: 'battery', label: 'Battery',
    d: 'M4 7.5h13a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2z M19 10.5h2v3h-2 M6 12h3 M7.5 10.5v3 M13 12h3',
    words: ['battery', 'aa', 'aaa', 'power bank', 'battery pack', '9v'],
  },
  {
    key: 'laptop', label: 'Laptop',
    d: 'M5 4.5h14a1 1 0 0 1 1 1V15H4V5.5a1 1 0 0 1 1-1z M2.5 18.5L4 15h16l1.5 3.5a1 1 0 0 1-1 1.5h-17a1 1 0 0 1-1-1.5z',
    words: ['laptop', 'computer', 'macbook', 'chromebook', 'pc', 'notebook computer'],
  },
  {
    key: 'phone', label: 'Phone',
    d: 'M9 2.5h6a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2z M11 5h2 M12 18.5h.01',
    words: ['phone', 'cell phone', 'cellphone', 'smartphone', 'iphone', 'mobile phone'],
  },
  {
    key: 'tablet', label: 'Tablet',
    d: 'M6 2.5h12a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2z M4 18h16 M12 20h.01',
    words: ['tablet', 'ipad', 'kindle', 'e reader', 'ereader'],
  },
  {
    key: 'headphones', label: 'Headphones',
    d: 'M3 18v-6a9 9 0 0 1 18 0v6 M3 14h3a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z M21 14h-3a1 1 0 0 0-1 1v5a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1z',
    words: ['headphones', 'headphone', 'headset'],
  },
  {
    key: 'earbuds', label: 'Earbuds',
    d: 'M8 4a3 3 0 1 0 0 6v9a1.5 1.5 0 0 0 3 0V7a3 3 0 0 0-3-3z M16 4a3 3 0 1 1 0 6v9a1.5 1.5 0 0 1-3 0V7a3 3 0 0 1 3-3z',
    words: ['earbud', 'earbuds', 'airpod', 'airpods', 'earphone', 'earphones'],
  },
  {
    key: 'camera', label: 'Camera',
    d: 'M3 8a2 2 0 0 1 2-2h2.5l1.5-2h6l1.5 2H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M16 13a4 4 0 1 1-8 0a4 4 0 1 1 8 0',
    words: ['camera', 'camcorder', 'gopro', 'lens', 'camera lens', 'tripod', 'dslr'],
  },
  {
    key: 'keyboard', label: 'Keyboard',
    d: 'M3 6h18a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z M6 10h.01 M10 10h.01 M14 10h.01 M18 10h.01 M6 14h.01 M18 14h.01 M9 14h6',
    words: ['keyboard', 'computer keyboard'],
  },
  {
    key: 'mouse', label: 'Mouse',
    d: 'M12 3a6 6 0 0 1 6 6v6a6 6 0 0 1-12 0V9a6 6 0 0 1 6-6z M12 7v3',
    words: ['mouse', 'computer mouse', 'mouse pad', 'mousepad', 'trackpad'],
  },
  {
    key: 'monitor', label: 'Monitor',
    d: 'M3 4h18a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z M12 16v4 M8 20h8',
    words: ['monitor', 'tv', 'television', 'screen', 'display', 'computer monitor'],
  },
  {
    key: 'remote', label: 'Remote control',
    d: 'M9 2.5h6a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H9A1.5 1.5 0 0 1 7.5 20V4A1.5 1.5 0 0 1 9 2.5z M13.5 7a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0 M10.5 12h.01 M13.5 12h.01 M10.5 15h.01 M13.5 15h.01 M10.5 18h.01 M13.5 18h.01',
    words: ['remote', 'remote control', 'universal remote'],
  },
  {
    key: 'speaker', label: 'Speaker',
    d: 'M7 2.5h10a1 1 0 0 1 1 1v17a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1z M15.5 14.5a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0 M13.5 7a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0',
    words: ['speaker', 'bluetooth speaker', 'smart speaker', 'soundbar', 'sound bar', 'radio', 'subwoofer'],
  },
  {
    key: 'game-controller', label: 'Game controller',
    d: 'M7 7h10a5 5 0 0 1 4.9 6l-.9 4a2.5 2.5 0 0 1-4.3 1.1L15 16H9l-1.7 2.1A2.5 2.5 0 0 1 3 17l-.9-4A5 5 0 0 1 7 7z M6 11.5h3 M7.5 10v3 M15 11h.01 M17.5 13h.01',
    words: ['game controller', 'controller', 'video game', 'game console', 'console', 'gamepad', 'joystick', 'nintendo', 'playstation', 'xbox'],
  },
  {
    key: 'hard-drive', label: 'Hard drive',
    d: 'M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z M2 13h20 M6 15.5h.01 M10 15.5h.01',
    words: ['hard drive', 'external drive', 'external hard drive', 'drive', 'hdd', 'ssd', 'backup drive'],
  },
  {
    key: 'router', label: 'Router',
    d: 'M3 13h18a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z M6 13l-1-9 M18 13l1-9 M6 16.5h.01 M9 16.5h.01 M12 16.5h.01 M10 8.5a3 3 0 0 1 4 0 M8.5 6.5a5 5 0 0 1 7 0',
    words: ['router', 'modem', 'wifi', 'wi fi', 'network switch', 'mesh router'],
  },
  {
    key: 'power-strip', label: 'Power strip',
    d: 'M3 8h15a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z M5 11v2 M7 11v2 M9.5 11v2 M11.5 11v2 M14 11v2 M16 11v2 M19 12h1.5a1.5 1.5 0 0 1 1.5 1.5V20',
    words: ['power strip', 'surge protector', 'power bar', 'outlet', 'multi plug'],
  },
  {
    key: 'lightbulb', label: 'Light bulb',
    d: 'M9 18h6 M10 21h4 M12 2.5a6.5 6.5 0 0 0-4 11.6c.6.5 1 1.2 1 2V16h6v-.9c0-.8.4-1.5 1-2A6.5 6.5 0 0 0 12 2.5z',
    words: ['lightbulb', 'light bulb', 'bulb', 'led bulb', 'spare bulb'],
  },
  {
    key: 'usb-stick', label: 'USB stick',
    d: 'M8 9h8v11a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1z M9.5 9V3h5v6 M11 5.5h.01 M13 5.5h.01',
    words: ['usb stick', 'flash drive', 'thumb drive', 'usb drive', 'memory stick', 'sd card', 'memory card'],
  },
]

export default glyphs
