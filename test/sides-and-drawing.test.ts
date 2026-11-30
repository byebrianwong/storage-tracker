import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { freshDb, seedHousehold, type TestDb } from './pg'

/**
 * Migration 20261129000100: closet sides and drawn floor plans, run against
 * real Postgres (PGlite) with the real migrations.
 */

async function zone(db: TestDb, floorId: string, name: string, gridCols = 12) {
  const r = await db.query<{ id: string }>(
    `insert into zones (floor_id, name, polygon, grid_cols)
     values ($1, $2, '[[0.1,0.1],[0.5,0.1],[0.5,0.5],[0.1,0.5]]', $3) returning id`,
    [floorId, name, gridCols],
  )
  return r.rows[0].id
}

async function sides(db: TestDb, zoneId: string) {
  return (await db.query<{ id: string; name: string; position: number; grid_cols: number }>(
    `select id, name, position, grid_cols from zone_sides where zone_id = $1 order by position`,
    [zoneId],
  )).rows
}

describe('closet sides', () => {
  let db: TestDb
  let floorId: string
  let householdId: string

  beforeAll(async () => {
    db = await freshDb()
    const seed = await seedHousehold(db, 'sides@example.com')
    floorId = seed.floorId
    householdId = seed.householdId
  })
  afterAll(async () => { await db.close() })

  it('gives every new zone one side called Back, with the zone column count', async () => {
    const z = await zone(db, floorId, 'Entry closet', 10)
    const rows = await sides(db, z)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ name: 'Back', position: 0, grid_cols: 10 })
  })

  it('puts a shelf inserted without a side on the first side', async () => {
    const z = await zone(db, floorId, 'Linen')
    const [back] = await sides(db, z)
    const left = await db.query<{ id: string }>(
      `insert into zone_sides (zone_id, name, position) values ($1, 'Left', -1) returning id`, [z])
    const shelf = await db.query<{ side_id: string }>(
      `insert into shelves (zone_id, name, row_index) values ($1, 'Top', 0) returning side_id`, [z])
    // Left has the lowest position, so it is the first side now.
    expect(shelf.rows[0].side_id).toBe(left.rows[0].id)
    expect(shelf.rows[0].side_id).not.toBe(back.id)
  })

  it('refuses a shelf whose side belongs to another zone', async () => {
    const a = await zone(db, floorId, 'A')
    const b = await zone(db, floorId, 'B')
    const [sideOfB] = await sides(db, b)
    await expect(db.query(
      `insert into shelves (zone_id, side_id, name, row_index) values ($1, $2, 'Top', 0)`,
      [a, sideOfB.id],
    )).rejects.toThrow(/shelves_side_fk/)
  })

  it('deletes a side together with its shelves and containers', async () => {
    const z = await zone(db, floorId, 'Walk-in')
    const right = await db.query<{ id: string }>(
      `insert into zone_sides (zone_id, name, position) values ($1, 'Right', 1) returning id`, [z])
    const shelf = await db.query<{ id: string }>(
      `insert into shelves (zone_id, side_id, name, row_index) values ($1, $2, 'Rod', 0) returning id`,
      [z, right.rows[0].id])
    await db.query(
      `insert into containers (shelf_id, label, col_start, col_span) values ($1, 'Rod', 0, 12)`,
      [shelf.rows[0].id])

    await db.query(`delete from zone_sides where id = $1`, [right.rows[0].id])

    const left = await db.query(`select 1 from shelves where id = $1`, [shelf.rows[0].id])
    expect(left.rows).toHaveLength(0)
  })

  it('reorders one side without touching the shelves of another', async () => {
    const z = await zone(db, floorId, 'Pantry')
    const [back] = await sides(db, z)
    const left = (await db.query<{ id: string }>(
      `insert into zone_sides (zone_id, name, position) values ($1, 'Left', -1) returning id`, [z])).rows[0].id

    const add = async (side: string, name: string, row: number) => (await db.query<{ id: string }>(
      `insert into shelves (zone_id, side_id, name, row_index) values ($1, $2, $3, $4) returning id`,
      [z, side, name, row])).rows[0].id

    const b1 = await add(back.id, 'Back 1', 0)
    const l1 = await add(left, 'Left 1', 1)
    const b2 = await add(back.id, 'Back 2', 2)
    const b3 = await add(back.id, 'Back 3', 3)

    await db.query(`select set_shelf_order($1, $2)`, [back.id, [b3, b1, b2]])

    const rows = (await db.query<{ id: string; row_index: number }>(
      `select id, row_index from shelves where zone_id = $1 order by row_index`, [z])).rows
    expect(rows.map((r) => r.id)).toEqual([b3, l1, b1, b2])
  })

  it('refuses a shelf order that does not match the side', async () => {
    const z = await zone(db, floorId, 'Hall')
    const [back] = await sides(db, z)
    const s = (await db.query<{ id: string }>(
      `insert into shelves (zone_id, side_id, name, row_index) values ($1, $2, 'Only', 0) returning id`,
      [z, back.id])).rows[0].id
    await expect(db.query(`select set_shelf_order($1, $2)`, [back.id, [s, s]]))
      .rejects.toThrow(/does not match/)
  })

  it('names the side in search results and sync context once a closet has two sides', async () => {
    const z = await zone(db, floorId, 'Primary closet')
    const [back] = await sides(db, z)
    const shelf = (await db.query<{ id: string }>(
      `insert into shelves (zone_id, side_id, name, row_index) values ($1, $2, 'Top shelf', 0) returning id`,
      [z, back.id])).rows[0].id
    const container = (await db.query<{ id: string }>(
      `insert into containers (shelf_id, label, col_start, col_span) values ($1, 'Bin', 0, 4) returning id`,
      [shelf])).rows[0].id
    await db.query(
      `insert into items (household_id, container_id, name) values ($1, $2, 'Zebra scarf')`,
      [householdId, container])

    const shelfName = async () => (await db.query<{ shelf_name: string }>(
      `select shelf_name from search_items('zebra')`)).rows[0].shelf_name
    const contextName = async () => (await db.query<{ shelf_name: string }>(
      `select shelf_name from container_context($1)`, [container])).rows[0].shelf_name

    expect(await shelfName()).toBe('Top shelf')
    expect(await contextName()).toBe('Top shelf')

    await db.query(`insert into zone_sides (zone_id, name, position) values ($1, 'Left', -1)`, [z])

    expect(await shelfName()).toBe('Back / Top shelf')
    expect(await contextName()).toBe('Back / Top shelf')
  })

  it('still creates the Unsorted container through the old insert path', async () => {
    const id = (await db.query<{ ensure_unsorted_container: string }>(
      `select ensure_unsorted_container($1)`, [householdId])).rows[0].ensure_unsorted_container
    expect(id).toBeTruthy()
  })

  it('keeps sides inside the household', async () => {
    const outsider = await seedHousehold(db, 'outsider-sides@example.com')
    const z = await zone(db, floorId, 'Private')
    await db.query(`grant select, insert, update, delete on all tables in schema storage_tracker to authenticated`)
    const visible = await db.asUser(outsider.userId, async () =>
      (await db.query(`select 1 from zone_sides where zone_id = $1`, [z])).rows.length)
    expect(visible).toBe(0)
  })
})

describe('resize_floor', () => {
  let db: TestDb
  let floorId: string

  beforeAll(async () => {
    db = await freshDb()
    floorId = (await seedHousehold(db, 'resize@example.com')).floorId
  })
  afterAll(async () => { await db.close() })

  it('keeps everything at the same distance in feet when a drawn plan grows', async () => {
    await db.query(
      `update floors set width_ft = 40, depth_ft = 30,
         walls = '[{"a":[0.5,0.5],"b":[1,0.5],"kind":"wall"}]',
         labels = '[{"x":0.25,"y":1,"text":"Kitchen"}]'
       where id = $1`, [floorId])
    const z = (await db.query<{ id: string }>(
      `insert into zones (floor_id, name, polygon, label_anchor)
       values ($1, 'Closet', '[[0,0],[0.5,0],[0.5,0.5]]', '{"x":0.5,"y":0.5,"anchor":"middle"}')
       returning id`, [floorId])).rows[0].id

    await db.query(`select resize_floor($1, 80, 60)`, [floorId])

    const floor = (await db.query<{ width_ft: string; walls: unknown; labels: unknown }>(
      `select width_ft, walls, labels from floors where id = $1`, [floorId])).rows[0]
    expect(Number(floor.width_ft)).toBe(80)
    expect(floor.walls).toEqual([{ a: [0.25, 0.25], b: [0.5, 0.25], kind: 'wall' }])
    expect(floor.labels).toEqual([{ x: 0.125, y: 0.5, text: 'Kitchen' }])

    const zoneRow = (await db.query<{ polygon: unknown; label_anchor: unknown }>(
      `select polygon, label_anchor from zones where id = $1`, [z])).rows[0]
    expect(zoneRow.polygon).toEqual([[0, 0], [0.25, 0], [0.25, 0.25]])
    expect(zoneRow.label_anchor).toEqual({ x: 0.25, y: 0.25, anchor: 'middle' })
  })

  it('refuses to shrink past something drawn on the plan', async () => {
    // The wall now ends at 0.5 of 80 ft, which is 40 ft from the left.
    await expect(db.query(`select resize_floor($1, 30, 60)`, [floorId]))
      .rejects.toThrow(/outside the new size/)
  })

  it('only changes the stored size when the plan is an uploaded image', async () => {
    await db.query(`update floors set plan_path = 'x/plan.png' where id = $1`, [floorId])
    const before = (await db.query<{ walls: unknown }>(
      `select walls from floors where id = $1`, [floorId])).rows[0].walls
    await db.query(`select resize_floor($1, 20, 15)`, [floorId])
    const after = (await db.query<{ walls: unknown; width_ft: string }>(
      `select walls, width_ft from floors where id = $1`, [floorId])).rows[0]
    expect(after.walls).toEqual(before)
    expect(Number(after.width_ft)).toBe(20)
  })

  it('rejects walls stored as something other than a list', async () => {
    await expect(db.query(`update floors set walls = '{}' where id = $1`, [floorId]))
      .rejects.toThrow(/floors_walls_is_array/)
  })
})
