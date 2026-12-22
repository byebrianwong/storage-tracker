import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { freshDb, seedHousehold, type TestDb } from './pg'

/**
 * Removing items as a signed-in user, against real Postgres with the real
 * migrations. The other suites change deleted_at as a superuser, which skips
 * row level security. That is how a Remove button that never worked got through.
 */
describe('removing an item', () => {
  let db: TestDb
  let owner: Awaited<ReturnType<typeof seedHousehold>>
  let stranger: Awaited<ReturnType<typeof seedHousehold>>

  beforeAll(async () => {
    db = await freshDb()
    owner = await seedHousehold(db, 'owner@example.com')
    stranger = await seedHousehold(db, 'stranger@example.com')
  })
  afterAll(async () => { await db.close() })

  const newItem = async (name: string) => (await db.query<{ id: string }>(
    `insert into items (household_id, name) values ($1, $2) returning id`,
    [owner.householdId, name],
  )).rows[0].id

  const deletedAt = async (id: string) => (await db.query<{ deleted_at: Date | null }>(
    `select deleted_at from items where id = $1`, [id],
  )).rows[0].deleted_at

  const setDeleted = (userId: string, id: string, deleted: boolean) => db.asUser(userId, async () =>
    (await db.query<{ ok: boolean }>(`select set_item_deleted($1, $2) as ok`, [id, deleted])).rows[0].ok)

  it('works for a member of the household, and can be reversed', async () => {
    const id = await newItem('Tent')

    expect(await setDeleted(owner.userId, id, true)).toBe(true)
    expect(await deletedAt(id)).not.toBeNull()

    expect(await setDeleted(owner.userId, id, false)).toBe(true)
    expect(await deletedAt(id)).toBeNull()
  })

  it('keeps the first removal time when removed twice', async () => {
    const id = await newItem('Lantern')
    await setDeleted(owner.userId, id, true)
    const first = await deletedAt(id)
    await setDeleted(owner.userId, id, true)
    expect(await deletedAt(id)).toEqual(first)
  })

  it('tells Notion to archive the page', async () => {
    const id = await newItem('Stove')
    await setDeleted(owner.userId, id, true)
    const { rows } = await db.query<{ op: string }>(
      `select op from sync_jobs where entity_id = $1 order by created_at, op`, [id])
    expect(rows.map((r) => r.op)).toContain('archive')
  })

  it('does nothing for someone in another household', async () => {
    const id = await newItem('Passport')
    expect(await setDeleted(stranger.userId, id, true)).toBe(false)
    expect(await deletedAt(id)).toBeNull()
  })

  it('cannot be called without signing in', async () => {
    const id = await newItem('Keys')
    await db.exec('set role anon')
    try {
      await expect(db.query(`select set_item_deleted($1, true)`, [id])).rejects.toThrow(/permission denied/)
    } finally {
      await db.exec('reset role')
    }
    expect(await deletedAt(id)).toBeNull()
  })

  it('needs the function: a plain update is refused', async () => {
    const id = await newItem('Rope')
    await expect(db.asUser(owner.userId, () =>
      db.query(`update items set deleted_at = now() where id = $1`, [id]))).rejects.toThrow(/row-level security/)
  })
})

describe('deleting a storage area', () => {
  it('leaves its items with no location, which is why the app refuses while it has any', async () => {
    const db = await freshDb()
    const { floorId, householdId } = await seedHousehold(db, 'zones@example.com')
    const one = async (sql: string, params: unknown[]) =>
      (await db.query<{ id: string }>(sql, params as never[])).rows[0].id
    const zone = await one(
      `insert into zones (floor_id, name, polygon) values ($1, 'Closet', '[[0,0],[1,0],[1,1]]') returning id`, [floorId])
    const shelf = await one(
      `insert into shelves (zone_id, name, row_index) values ($1, 'Top', 0) returning id`, [zone])
    const box = await one(
      `insert into containers (shelf_id, label, col_start, col_span) values ($1, 'Bin', 0, 3) returning id`, [shelf])
    const item = await one(
      `insert into items (household_id, container_id, name) values ($1, $2, 'Tent') returning id`, [householdId, box])

    await db.query(`delete from zones where id = $1`, [zone])

    const { rows } = await db.query<{ container_id: string | null; deleted_at: string | null }>(
      `select container_id, deleted_at from items where id = $1`, [item])
    expect(rows).toEqual([{ container_id: null, deleted_at: null }])
    await db.close()
  })
})
