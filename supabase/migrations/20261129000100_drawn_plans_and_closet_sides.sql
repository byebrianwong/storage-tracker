-- Drawn floor plans, and closets with more than one wall
--
-- Two changes.
--
-- 1. A floor plan no longer needs an uploaded image. A floor now has a real
--    size in feet and a drawing: walls (with doors and windows) and room
--    labels, stored as jsonb on the floor row. The image, when there is one,
--    is drawn underneath. All points stay normalized to 0..1, exactly like
--    zone polygons, so one coordinate system covers everything on the plan.
--
-- 2. A closet (zone) can have several walls with storage on them, for example
--    the left, back and right walls of a walk-in closet. Each wall is a row in
--    zone_sides with its own column grid. Every shelf belongs to one side.
--    Every existing zone gets one side called "Back", holding all its shelves,
--    so existing closets look and behave exactly as before.

set search_path = storage_tracker, extensions, public;

/* ------------------------------------------------------------------------ */
/* 1. Drawn floor plans                                                       */
/* ------------------------------------------------------------------------ */

alter table floors
  -- Real size of the drawing area. Null means "not set": the app then uses
  -- 40 ft by 30 ft. When an image is uploaded, the image sets the shape and
  -- width_ft only sets the scale of the grid.
  add column width_ft numeric,
  add column depth_ft numeric,
  -- [{"a":[x,y],"b":[x,y],"kind":"wall"|"door"|"window"}], normalized
  add column walls jsonb not null default '[]'::jsonb,
  -- [{"x":0.1,"y":0.2,"text":"Kitchen"}], normalized
  add column labels jsonb not null default '[]'::jsonb,
  add constraint floors_size_range check (
    (width_ft is null or (width_ft > 0 and width_ft <= 500))
    and (depth_ft is null or (depth_ft > 0 and depth_ft <= 500))
  ),
  add constraint floors_walls_is_array check (jsonb_typeof(walls) = 'array'),
  add constraint floors_labels_is_array check (jsonb_typeof(labels) = 'array');

/*
  Change the size of a drawn plan without moving anything in the real world.

  Points are stored as fractions of the plan's width and depth. If the plan
  grows from 40 ft to 50 ft wide and the fractions stayed the same, every wall
  and closet would stretch by 25%. So this rescales every stored point by
  old size / new size, which keeps each one at the same distance in feet from
  the top left corner. Shrinking the plan past something drawn on it is
  refused rather than clipped.

  A floor with an uploaded image is different: the image defines the frame, so
  only the stored size changes (it sets the grid scale) and no point moves.

  One function so the floor and its zones change in one transaction.
  Security invoker, so RLS decides whether the caller may touch this floor.
*/
create or replace function resize_floor(p_floor uuid, p_width numeric, p_depth numeric)
returns void
language plpgsql
security invoker
set search_path = storage_tracker, extensions, public, pg_temp as $$
declare
  old_w numeric;
  old_d numeric;
  drawn boolean;
  sx numeric;
  sy numeric;
  -- A rounding error from an earlier resize must not block the next one.
  tolerance constant numeric := 0.000001;
begin
  if p_width is null or p_depth is null
     or p_width <= 0 or p_depth <= 0 or p_width > 500 or p_depth > 500 then
    raise exception 'Plan size must be between 0 and 500 ft';
  end if;

  select coalesce(width_ft, 40), coalesce(depth_ft, 30), plan_path is null
    into old_w, old_d, drawn
  from floors where id = p_floor
  for update;

  if not found then
    raise exception 'Floor not found';
  end if;

  if not drawn then
    update floors set width_ft = p_width, depth_ft = p_depth where id = p_floor;
    return;
  end if;

  sx := old_w / p_width;
  sy := old_d / p_depth;

  if exists (
       select 1 from zones z, jsonb_array_elements(z.polygon) p
       where z.floor_id = p_floor
         and ((p->>0)::numeric * sx > 1 + tolerance or (p->>1)::numeric * sy > 1 + tolerance)
     )
     or exists (
       select 1 from floors f, jsonb_array_elements(f.walls) w
       where f.id = p_floor
         and ((w->'a'->>0)::numeric * sx > 1 + tolerance
           or (w->'a'->>1)::numeric * sy > 1 + tolerance
           or (w->'b'->>0)::numeric * sx > 1 + tolerance
           or (w->'b'->>1)::numeric * sy > 1 + tolerance)
     )
     or exists (
       select 1 from floors f, jsonb_array_elements(f.labels) l
       where f.id = p_floor
         and ((l->>'x')::numeric * sx > 1 + tolerance or (l->>'y')::numeric * sy > 1 + tolerance)
     )
  then
    raise exception 'Something on the plan sits outside the new size. Move it first.';
  end if;

  update zones z set polygon = (
    select jsonb_agg(
      jsonb_build_array(
        least(1, round((p->>0)::numeric * sx, 6)),
        least(1, round((p->>1)::numeric * sy, 6))
      ) order by ord)
    from jsonb_array_elements(z.polygon) with ordinality as t(p, ord)
  )
  where z.floor_id = p_floor;

  update zones set label_anchor = label_anchor || jsonb_build_object(
      'x', least(1, round((label_anchor->>'x')::numeric * sx, 6)),
      'y', least(1, round((label_anchor->>'y')::numeric * sy, 6)))
  where floor_id = p_floor and label_anchor is not null;

  update floors f set
    width_ft = p_width,
    depth_ft = p_depth,
    walls = coalesce((
      select jsonb_agg(w || jsonb_build_object(
        'a', jsonb_build_array(
          least(1, round((w->'a'->>0)::numeric * sx, 6)),
          least(1, round((w->'a'->>1)::numeric * sy, 6))),
        'b', jsonb_build_array(
          least(1, round((w->'b'->>0)::numeric * sx, 6)),
          least(1, round((w->'b'->>1)::numeric * sy, 6)))
      ) order by ord)
      from jsonb_array_elements(f.walls) with ordinality as t(w, ord)
    ), '[]'::jsonb),
    labels = coalesce((
      select jsonb_agg(l || jsonb_build_object(
        'x', least(1, round((l->>'x')::numeric * sx, 6)),
        'y', least(1, round((l->>'y')::numeric * sy, 6))
      ) order by ord)
      from jsonb_array_elements(f.labels) with ordinality as t(l, ord)
    ), '[]'::jsonb)
  where f.id = p_floor;
end $$;

grant execute on function resize_floor(uuid, numeric, numeric) to authenticated;

/* ------------------------------------------------------------------------ */
/* 2. Closet sides                                                            */
/* ------------------------------------------------------------------------ */

create table zone_sides (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references zones(id) on delete cascade,
  name text not null,                    -- "Left", "Back", "Right"
  -- Order around the closet as you face into it, left to right. Not unique:
  -- adding a wall on the left uses min(position) - 1, so nothing renumbers.
  position int not null default 0,
  -- Column grid for this wall. A walk-in's back wall is often wider than its
  -- side walls, so this lives on the side, not the zone.
  grid_cols int not null default 12,
  created_at timestamptz not null default now(),
  -- Target of the composite foreign key on shelves below.
  unique (id, zone_id),
  check (grid_cols between 1 and 48)
);

create index zone_sides_zone_idx on zone_sides(zone_id, position);

alter table zone_sides enable row level security;

create policy zone_sides_rw on zone_sides
  for all using (zone_is_visible(zone_id)) with check (zone_is_visible(zone_id));

-- Default privileges from the RLS migration already cover a new table; stated
-- here too so this file does not depend on that.
grant all on zone_sides to anon, authenticated, service_role;

-- One side per existing zone, inheriting the zone's column count.
insert into zone_sides (zone_id, name, position, grid_cols)
select id, 'Back', 0, grid_cols from zones;

alter table shelves add column side_id uuid;

update shelves s set side_id = zs.id
from zone_sides zs
where zs.zone_id = s.zone_id;

alter table shelves alter column side_id set not null;

-- Composite, so a shelf can never point at a side of a different zone. That
-- keeps shelves.zone_id trustworthy, which RLS and the sync triggers rely on.
alter table shelves
  add constraint shelves_side_fk foreign key (side_id, zone_id)
  references zone_sides(id, zone_id) on delete cascade;

create index shelves_side_idx on shelves(side_id);

/*
  row_index stays unique per zone and still orders shelves top to bottom; a
  side's shelves are simply the zone's shelves with that side_id, in row_index
  order. The constraint becomes deferrable so set_shelf_order can swap two
  values in one statement: Postgres checks a plain unique constraint row by
  row, so a swap would collide halfway through.
*/
alter table shelves drop constraint shelves_zone_id_row_index_key;
alter table shelves
  add constraint shelves_zone_row_unique unique (zone_id, row_index)
  deferrable initially immediate;

-- Every new zone starts with one side, so the editors never see a zone with
-- nowhere to put a shelf.
create or replace function zone_default_side()
returns trigger
language plpgsql
set search_path = storage_tracker, extensions, public, pg_temp as $$
begin
  insert into zone_sides (zone_id, name, position, grid_cols)
  values (new.id, 'Back', 0, new.grid_cols);
  return new;
end $$;

create trigger zones_default_side
  after insert on zones
  for each row execute function zone_default_side();

/*
  A shelf inserted without a side goes on the zone's first side. This keeps
  every insert written before sides existed working unchanged, including
  ensure_unsorted_container and the sync code.
*/
create or replace function shelf_default_side()
returns trigger
language plpgsql
set search_path = storage_tracker, extensions, public, pg_temp as $$
begin
  if new.side_id is null then
    select id into new.side_id
    from zone_sides
    where zone_id = new.zone_id
    order by position, created_at
    limit 1;

    if new.side_id is null then
      insert into zone_sides (zone_id, name) values (new.zone_id, 'Back')
      returning id into new.side_id;
    end if;
  end if;
  return new;
end $$;

create trigger shelves_default_side
  before insert on shelves
  for each row execute function shelf_default_side();

/*
  Reorder one side's shelves. The side's shelves keep the set of row_index
  values they already hold and are handed them in the new order, so shelves
  on other sides are never touched.
*/
create or replace function set_shelf_order(p_side uuid, p_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = storage_tracker, extensions, public, pg_temp as $$
declare
  slots int[];
  n int;
begin
  select array_agg(row_index order by row_index) into slots
  from shelves where side_id = p_side;

  n := coalesce(array_length(slots, 1), 0);

  if n = 0
     or n <> coalesce(array_length(p_ids, 1), 0)
     or n <> (select count(distinct x) from unnest(p_ids) as x)
     or exists (
       select 1 from unnest(p_ids) as t(id)
       where not exists (select 1 from shelves s where s.id = t.id and s.side_id = p_side)
     )
  then
    raise exception 'That shelf list does not match the shelves on this side';
  end if;

  set constraints shelves_zone_row_unique deferred;

  update shelves s set row_index = slots[t.ord]
  from unnest(p_ids) with ordinality as t(id, ord)
  where s.id = t.id;
end $$;

grant execute on function set_shelf_order(uuid, uuid[]) to authenticated;

/*
  The shelf name people see in search results and in Notion. In a closet with
  one side it is just the shelf name. With several sides, "Top shelf" alone is
  ambiguous, so the side name goes in front: "Left / Top shelf".
*/
create or replace function shelf_display_name(p_shelf uuid)
returns text
language sql stable
set search_path = storage_tracker, extensions, public, pg_temp as $$
  select case
    when (select count(*) from zone_sides other where other.zone_id = s.zone_id) > 1
      then zs.name || ' / ' || s.name
    else s.name
  end
  from shelves s
  join zone_sides zs on zs.id = s.side_id
  where s.id = p_shelf;
$$;

grant execute on function shelf_display_name(uuid) to authenticated;

-- Same signature and body as in 20260727000500_sync_rpc.sql, except the shelf
-- name now goes through shelf_display_name.
create or replace function container_context(c uuid)
returns table (
  id uuid, household_id uuid, label text, kind text, zone_name text, shelf_name text
)
language sql stable
set search_path = storage_tracker, extensions, public, pg_temp as $$
  select c2.id, homes.household_id, c2.label, c2.kind::text, z.name, shelf_display_name(s.id)
  from containers c2
  join shelves s on s.id = c2.shelf_id
  join zones z on z.id = s.zone_id
  join floors f on f.id = z.floor_id
  join homes on homes.id = f.home_id
  where c2.id = c;
$$;

-- Same signature and body as in 20260727000400_rpc.sql, except the returned
-- shelf name goes through shelf_display_name. Matching still uses the bare
-- shelf name, plus the side name, so "left" finds the left wall.
create or replace function search_items(q text, lim int default 25)
returns table (
  item_id uuid,
  name text,
  quantity int,
  category text,
  rank real,
  zone_id uuid,
  zone_name text,
  shelf_name text,
  container_id uuid,
  container_label text
)
language sql stable
set search_path = storage_tracker, extensions, public, pg_temp as $$
  with needle as (
    select lower(btrim(q)) as t,
           websearch_to_tsquery('english', btrim(q)) as tsq
  )
  select
    i.id,
    i.name,
    i.quantity,
    i.category,
    (
      case when lower(i.name) = n.t then 1.0
           when lower(i.name) like n.t || '%' then 0.8
           when lower(i.name) like '%' || n.t || '%' then 0.6
           else 0.0 end
      + case when n.tsq is not null and i.search_tsv @@ n.tsq
             then 0.4 + ts_rank(i.search_tsv, n.tsq) else 0.0 end
      + similarity(lower(i.name), n.t) * 0.3
      + case when lower(coalesce(c.label,'')) like '%' || n.t || '%'
              or lower(coalesce(z.name,''))  like '%' || n.t || '%'
              or lower(coalesce(s.name,''))  like '%' || n.t || '%'
              or lower(coalesce(zs.name,'')) like '%' || n.t || '%'
             then 0.25 else 0.0 end
    )::real as rank,
    z.id, z.name, case when s.id is null then null else shelf_display_name(s.id) end, c.id, c.label
  from items i
  cross join needle n
  left join containers c on c.id = i.container_id
  left join shelves s on s.id = c.shelf_id
  left join zone_sides zs on zs.id = s.side_id
  left join zones z on z.id = s.zone_id
  where i.deleted_at is null
    and n.t <> ''
    and (
      i.search_tsv @@ n.tsq
      or lower(i.name) like '%' || n.t || '%'
      -- typo tolerance, section 8. 0.25 is loose enough to catch a
      -- transposition in a short word without returning the whole table.
      or similarity(lower(i.name), n.t) > 0.25
      or lower(coalesce(c.label,'')) like '%' || n.t || '%'
      or lower(coalesce(z.name,''))  like '%' || n.t || '%'
      or lower(coalesce(s.name,''))  like '%' || n.t || '%'
      or lower(coalesce(zs.name,'')) like '%' || n.t || '%'
    )
  order by rank desc, i.name asc
  limit greatest(1, least(lim, 100));
$$;
