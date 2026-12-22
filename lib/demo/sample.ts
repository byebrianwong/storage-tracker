import type { Item, PlanDrawing, Point, Wall, ZoneWithLayout } from '@/lib/types'
import type { PlanZone } from '@/components/plan/PlanCanvas'
import { planFrame } from '@/lib/plan/drawing'

/**
 * The condo from the design mock, as data.
 *
 * Used by the public demo. It never touches the database, so a stranger can see
 * the whole app working without an account and without us provisioning anything
 * for them.
 */

export type DemoItem = Pick<Item, 'id' | 'name' | 'quantity'> & Partial<Pick<Item, 'category' | 'tags' | 'notes'>>

type ShelfSpec = { name: string; boxes: { label: string; tag: string; span: number; items: string[] }[] }

type Spec = {
  id: string
  name: string
  code: string
  room: string
  /** Normalized 0..1 rectangle on the plan: [x, y, w, h]. */
  rect: [number, number, number, number]
  /** A one wall closet lists its shelves... */
  shelves?: ShelfSpec[]
  /** ...a closet with several walls lists them, left to right as you face in. */
  sides?: { name: string; shelves: ShelfSpec[] }[]
}

const SPECS: Spec[] = [
  { id: 'entry-closet', name: 'Entry closet', code: 'A1', room: 'Entry',
    rect: [0.047, 0.449, 0.157, 0.059], shelves: [
      { name: 'Top shelf', boxes: [
        { label: 'Bin A1a', tag: 'Winter', span: 4, items: ['Puffer jackets', 'Wool hats', 'Snow gloves'] },
        { label: 'Bin A1b', tag: 'Beach', span: 4, items: ['Beach towels', 'Sun hats', 'Collapsible cooler'] },
        { label: 'Bin A1c', tag: 'Dog', span: 4, items: ['Spare leash', 'Dog life vest', 'Travel bowl'] },
      ]},
      { name: 'Hanging rod', boxes: [
        { label: 'Rod', tag: 'Coats', span: 8, items: ['Rain shells', 'Guest coats'] },
        { label: 'Hooks', tag: 'Daily', span: 4, items: ['Dog harness', 'Tote bags'] },
      ]},
      { name: 'Floor', boxes: [
        { label: 'Left', tag: 'Cleaning', span: 5, items: ['Vacuum', 'Swiffer refills'] },
        { label: 'Right', tag: 'Shoes', span: 7, items: ['Rain boots', 'Hiking boots'] },
      ]},
    ]},

  // A walk-in, to show a closet with storage on three walls.
  { id: 'primary-closet', name: 'Primary closet', code: 'B1', room: 'Bedroom',
    rect: [0.047, 0.059, 0.15, 0.13], sides: [
      { name: 'Left', shelves: [
        { name: 'Top shelf', boxes: [
          { label: 'Bin B1d', tag: 'Winter', span: 6, items: ['Ski socks', 'Thermal layers'] },
          { label: 'Bin B1e', tag: 'Sports', span: 6, items: ['Swim gear', 'Tennis racket'] },
        ]},
        { name: 'Hanging rod', boxes: [
          { label: 'Left rod', tag: 'Coats', span: 12, items: ['Suits', 'Dress shirts'] },
        ]},
      ]},
      { name: 'Back', shelves: [
        { name: 'Shelf 2', boxes: [
          { label: 'Bin B1a', tag: 'Bedding', span: 6, items: ['Spare duvet', 'Flannel sheet set', 'Mattress protector'] },
          { label: 'Bin B1b', tag: 'Luggage', span: 6, items: ['Packing cubes', 'Travel adapters'] },
        ]},
        { name: 'Shelf 1', boxes: [
          { label: 'Bin B1c', tag: 'Docs', span: 4, items: ['Tax folders 2019 to 2024', 'Passports', 'Car title'] },
          { label: 'Open', tag: 'Spare', span: 8, items: ['Folded sweaters', 'Gift bags'] },
        ]},
      ]},
      { name: 'Right', shelves: [
        { name: 'Hanging rod', boxes: [
          { label: 'Right rod', tag: 'Coats', span: 12, items: ['Dresses', 'Rain jackets'] },
        ]},
        { name: 'Floor', boxes: [
          { label: 'Shoe rack', tag: 'Shoes', span: 8, items: ['Running shoes', 'Dress shoes', 'Sandals'] },
          { label: 'Hamper', tag: 'Daily', span: 4, items: ['Laundry bags'] },
        ]},
      ]},
    ]},

  { id: 'under-bed', name: 'Under bed', code: 'B2', room: 'Bedroom',
    rect: [0.233, 0.233, 0.167, 0.148], shelves: [
      { name: 'Left drawer', boxes: [
        { label: 'Drawer 1', tag: 'Bedding', span: 6, items: ['Summer quilt', 'Extra pillows'] },
        { label: 'Drawer 2', tag: 'Sports', span: 6, items: ['Yoga mats', 'Resistance bands'] },
      ]},
    ]},

  { id: 'linen', name: 'Linen cabinet', code: 'C1', room: 'Bath',
    rect: [0.43, 0.059, 0.073, 0.14], shelves: [
      { name: 'Upper', boxes: [
        { label: 'Basket', tag: 'Medicine', span: 6, items: ['First aid kit', 'Thermometer', 'Cold medicine'] },
        { label: 'Stack', tag: 'Bedding', span: 6, items: ['Bath towels', 'Hand towels'] },
      ]},
      { name: 'Lower', boxes: [
        { label: 'Bin C1a', tag: 'Paper', span: 12, items: ['Toilet paper bulk', 'Tissue boxes'] },
      ]},
    ]},

  { id: 'office-shelf', name: 'Office shelving', code: 'D1', room: 'Office',
    rect: [0.913, 0.064, 0.04, 0.339], shelves: [
      { name: 'Shelf 3', boxes: [
        { label: 'Box D1a', tag: 'Cables', span: 4, items: ['USB C cables', 'Old chargers', 'HDMI'] },
        { label: 'Box D1b', tag: 'Photos', span: 4, items: ['Photo prints', 'Negatives'] },
        { label: 'Box D1c', tag: 'Docs', span: 4, items: ['Warranty binder', 'Manuals'] },
      ]},
      { name: 'Shelf 2', boxes: [
        { label: 'Open', tag: 'Games', span: 7, items: ['Board games', 'Card decks'] },
        { label: 'Box D1d', tag: 'Spare', span: 5, items: ['Label maker', 'Notebooks'] },
      ]},
    ]},

  { id: 'media', name: 'Media console', code: 'E1', room: 'Living',
    rect: [0.233, 0.767, 0.187, 0.059], shelves: [
      { name: 'Cabinet', boxes: [
        { label: 'Left door', tag: 'Cables', span: 6, items: ['Power strips', 'Remote batteries'] },
        { label: 'Right door', tag: 'Games', span: 6, items: ['Switch dock', 'Controllers'] },
      ]},
    ]},

  { id: 'kitchen-uppers', name: 'Kitchen uppers', code: 'F1', room: 'Kitchen',
    rect: [0.653, 0.436, 0.233, 0.047], shelves: [
      { name: 'Top shelf', boxes: [
        { label: 'Cab 1', tag: 'Baking', span: 4, items: ['Stand mixer bowl', 'Cake pans', 'Piping tips'] },
        { label: 'Cab 2', tag: 'Spare', span: 4, items: ['Party plates', 'Serving platters'] },
        { label: 'Cab 3', tag: 'Bulk', span: 4, items: ['Mason jars', 'Thermoses'] },
      ]},
    ]},

  { id: 'pantry', name: 'Pantry', code: 'F2', room: 'Kitchen',
    rect: [0.913, 0.449, 0.04, 0.195], shelves: [
      { name: 'Shelf 3', boxes: [
        { label: 'Bin F2a', tag: 'Bulk', span: 6, items: ['Rice', 'Dried beans', 'Pasta'] },
        { label: 'Bin F2b', tag: 'Baking', span: 6, items: ['Flour', 'Sugar', 'Sprinkles'] },
      ]},
      { name: 'Shelf 1', boxes: [
        { label: 'Floor', tag: 'Cleaning', span: 12, items: ['Paper towels', 'Dish soap refills', 'Trash bags'] },
      ]},
    ]},

  { id: 'deck-box', name: 'Balcony deck box', code: 'G1', room: 'Balcony',
    rect: [0.663, 0.864, 0.153, 0.072], shelves: [
      { name: 'Deck box', boxes: [
        { label: 'Left half', tag: 'Camping', span: 6, items: ['Sleeping bags', 'Camp stove', 'Headlamps'] },
        { label: 'Right half', tag: 'Garden', span: 6, items: ['Potting soil', 'Hand trowel', 'Plant food'] },
      ]},
    ]},
]

function rectToPolygon([x, y, w, h]: [number, number, number, number]): [number, number][] {
  return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
}

/** Every spec as a list of walls, so one wall and several walls read the same. */
function sidesOf(spec: Spec): { name: string; shelves: ShelfSpec[] }[] {
  return spec.sides ?? [{ name: 'Back', shelves: spec.shelves ?? [] }]
}

/** Shelves across all of a spec's walls, in drawing order, with their wall. */
function shelvesOf(spec: Spec): { shelf: ShelfSpec; sideIndex: number }[] {
  return sidesOf(spec).flatMap((side, sideIndex) => side.shelves.map((shelf) => ({ shelf, sideIndex })))
}

export const DEMO_ZONES: ZoneWithLayout[] = SPECS.map((spec) => ({
  id: spec.id,
  floor_id: 'demo-floor',
  name: spec.name,
  code: spec.code,
  room_label: spec.room,
  polygon: rectToPolygon(spec.rect),
  label_anchor: null,
  grid_cols: 12,
  notes: null,
  sort_order: 0,
  sides: sidesOf(spec).map((side, i) => ({
    id: `${spec.id}-side${i}`,
    zone_id: spec.id,
    name: side.name,
    position: i,
    grid_cols: 12,
  })),
  shelves: shelvesOf(spec).map(({ shelf, sideIndex }, si) => {
    let col = 0
    return {
      id: `${spec.id}-s${si}`,
      zone_id: spec.id,
      side_id: `${spec.id}-side${sideIndex}`,
      name: shelf.name,
      row_index: si,
      height_units: 1,
      containers: shelf.boxes.map((box, bi) => {
        const start = col
        col += box.span
        return {
          id: `${spec.id}-s${si}-c${bi}`,
          shelf_id: `${spec.id}-s${si}`,
          label: box.label,
          kind: 'bin' as const,
          col_start: start,
          col_span: box.span,
          color_tag: box.tag,
          notes: null,
          capacity_hint: null,
          sort_order: bi,
          item_count: box.items.length,
        }
      }),
    }
  }),
}))

/** container id -> its items. */
export const DEMO_ITEMS: Record<string, DemoItem[]> = Object.fromEntries(
  SPECS.flatMap((spec) =>
    shelvesOf(spec).map(({ shelf }) => shelf).flatMap((shelf, si) =>
      shelf.boxes.map((box, bi) => [
        `${spec.id}-s${si}-c${bi}`,
        box.items.map((name, i) => ({ id: `${spec.id}-${si}-${bi}-${i}`, name, quantity: 1 })),
      ]),
    ),
  ),
)

export const DEMO_PLAN_ZONES: PlanZone[] = DEMO_ZONES.map((z) => ({
  id: z.id,
  name: z.name,
  code: z.code,
  polygon: z.polygon,
  labelAnchor: null,
  itemCount: z.shelves.reduce(
    (n, s) => n + s.containers.reduce((m, c) => m + c.item_count, 0), 0),
  colorTag: z.shelves[0]?.containers[0]?.color_tag ?? null,
}))

export const DEMO_TOTAL_ITEMS = DEMO_PLAN_ZONES.reduce((n, z) => n + z.itemCount, 0)

/** Flattened for the demo's client side search. */
export const DEMO_INDEX = DEMO_ZONES.flatMap((zone) =>
  zone.shelves.flatMap((shelf) =>
    shelf.containers.flatMap((container) =>
      (DEMO_ITEMS[container.id] ?? []).map((item) => ({
        item,
        zoneId: zone.id,
        zoneName: zone.name,
        shelfName: zone.sides.length > 1
          ? `${zone.sides.find((side) => side.id === shelf.side_id)?.name} / ${shelf.name}`
          : shelf.name,
        containerId: container.id,
        containerLabel: container.label,
        tag: container.color_tag ?? '',
      })),
    ),
  ),
)

/*
  The condo's floor plan, drawn as walls rather than an uploaded image: the
  same thing a household gets from the plan editor without uploading anything.
  Written in the 600 by 472 units of the original mock and normalized below.
*/
const MOCK_W = 600
const MOCK_H = 472
const at = (x: number, y: number): Point => [x / MOCK_W, y / MOCK_H]
const line = (x1: number, y1: number, x2: number, y2: number, kind: Wall['kind'] = 'wall'): Wall =>
  ({ a: at(x1, y1), b: at(x2, y2), kind })

export const DEMO_DRAWING: PlanDrawing = {
  walls: [
    // outside
    line(20, 20, 580, 20), line(580, 20, 580, 400), line(580, 400, 20, 400), line(20, 400, 20, 20),
    // inside
    line(20, 200, 580, 200), line(250, 20, 250, 200), line(360, 20, 360, 200),
    line(130, 200, 130, 400), line(380, 200, 380, 400),
    // doors, drawn over the walls they cut
    line(60, 200, 92, 200, 'door'), line(292, 200, 322, 200, 'door'),
    line(420, 200, 452, 200, 'door'), line(52, 400, 92, 400, 'door'),
    // balcony railing
    line(380, 400, 380, 450, 'window'), line(380, 450, 580, 450, 'window'), line(580, 450, 580, 400, 'window'),
  ],
  labels: [
    // Where the mock wrote them: along the bottom edge of each room, clear of
    // the storage areas.
    { ...xy(62, 188), text: 'Bedroom' }, { ...xy(275, 188), text: 'Bath' },
    { ...xy(392, 188), text: 'Office' }, { ...xy(55, 388), text: 'Entry' },
    { ...xy(320, 388), text: 'Living / dining' }, { ...xy(415, 388), text: 'Kitchen' },
    { ...xy(540, 428), text: 'Balcony' },
  ],
}

function xy(x: number, y: number) {
  const [nx, ny] = at(x, y)
  return { x: nx, y: ny }
}

/** 600 mock units across is 36 ft, so one unit is 0.06 ft. */
export const DEMO_FRAME = planFrame({
  hasImage: false, planWidth: null, planHeight: null, widthFt: 36, depthFt: 36 * (MOCK_H / MOCK_W),
})
