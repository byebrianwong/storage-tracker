-- Remove and restore an item
--
-- Removing an item sets deleted_at. The app did that with a plain update, and
-- Postgres refused it for every signed-in user:
--
--   new row violates row-level security policy for table "items"
--
-- The items_select policy hides rows that have deleted_at set. When an update
-- has a WHERE clause, Postgres also checks the updated row against the select
-- policy, so a row could never be updated into a state the policy hides.
--
-- This function does the update instead. The select policy stays as it is, so
-- no query can return a removed item by forgetting to filter.

set search_path = storage_tracker, extensions, public;

-- Returns false when there is no such item in the caller's household.
create or replace function set_item_deleted(p_item uuid, p_deleted boolean)
returns boolean language plpgsql security definer
set search_path = storage_tracker, extensions, public, pg_temp as $$
begin
  -- security definer skips row level security, so the household check that the
  -- policies would have done has to be here.
  update items
     set deleted_at = case when p_deleted then coalesce(deleted_at, now()) end
   where id = p_item
     and is_household_member(household_id);
  return found;
end $$;

-- Postgres lets everyone run a new function by default, and 20260727000200 adds
-- a default grant for anon. Only a signed-in user can own an item, so nobody
-- else needs this one.
revoke all on function set_item_deleted(uuid, boolean) from public, anon;
grant execute on function set_item_deleted(uuid, boolean) to authenticated;
