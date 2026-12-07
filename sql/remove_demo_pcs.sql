-- Remove simulated Room OS computers. Safe to run more than once.
-- Does not replace public.app_write, so production-only ops stay intact.
--
-- How a row is classified:
--   is_demo = true  (or null)  seeded by supabase-sql/005_seed.sql, animated by demo.tick
--   is_demo = false            a real agent. /api/agent/heartbeat always sends is_demo:false,
--                              and app_write op pc.heartbeat upserts the row:
--                                insert ... on conflict (id) do nothing;
--                                update pcs set is_demo = false, last_seen = now(), ...
--                              public/agent.js posts that heartbeat about every 5 seconds.
--                              Deleting a real row is recoverable: the next heartbeat recreates it.
--
-- Related rows: commands and heartbeats reference pcs(id) on delete cascade.
-- issues.pc_id is on delete set null, so those tickets are deleted explicitly
-- or they would remain as orphaned seeded reports.

-- Each statement stands alone, so the Supabase SQL editor can run them one by one.

delete from public.commands
where pc_id in (select id from public.pcs where coalesce(is_demo, true));

delete from public.heartbeats
where pc_id in (select id from public.pcs where coalesce(is_demo, true));

delete from public.issues
where pc_id in (select id from public.pcs where coalesce(is_demo, true));

-- Seeded room-level tickets (no photo, no AI payload, default source).
-- A real report from /report sets source to photo|text and stores ai.
delete from public.issues
where photo is null
  and ai is null
  and coalesce(source, 'web') = 'web'
  and title in (
    'PC-12-ийн дэлгэц асахгүй байна',
    '4C-ийн проектор анивчаад унтарна',
    'Танхим хэт халуун (28°C)',
    '3-р эгнээний розетка ажиллахгүй',
    'PC-04 дээр Node.js хуучин',
    'Wi-Fi тасалддаг'
  );

delete from public.pcs where coalesce(is_demo, true) = true;

-- Admin "Хасах" on a stale computer. Separate from app_write on purpose.
create or replace function public.app_delete_pc(secret text, pc_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare r jsonb; ok boolean;
begin
  select exists(select 1 from private.cfg where k = 'secret' and v = secret) into ok;
  if not ok then raise exception 'forbidden'; end if;
  if pc_id is null or pc_id = '' then raise exception 'pc_id required'; end if;
  delete from public.pcs where id = pc_id returning to_jsonb(pcs) into r;
  return coalesce(r, '{}'::jsonb);
end $$;

revoke all on function public.app_delete_pc(text, text) from public;
grant execute on function public.app_delete_pc(text, text) to anon, authenticated;

-- What is left. Real agents only.
select id, label, is_demo, online, last_seen, hostname
from public.pcs
order by room_id, seat nulls last, label;
