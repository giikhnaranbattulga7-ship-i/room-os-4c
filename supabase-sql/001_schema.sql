create schema if not exists private;
create table if not exists private.cfg (k text primary key, v text not null);
revoke all on schema private from anon, authenticated;

create table public.rooms (
  id text primary key, name text not null, kind text not null, floor int not null default 4,
  capacity int not null, has_projector boolean default true, description text, sort int default 0
);
create table public.pcs (
  id text primary key, room_id text references public.rooms(id) on delete cascade,
  label text not null, row_no int not null, col_no int not null,
  status text not null default 'working' check (status in ('working','broken','repair')),
  hostname text, os text, cpu_model text, ram_gb numeric, disk_gb numeric,
  cpu_pct numeric, ram_pct numeric, disk_free_gb numeric,
  online boolean default false, last_seen timestamptz, agent_version text,
  software jsonb default '[]'::jsonb, note text
);
create table public.schedule (
  id bigserial primary key, room_id text references public.rooms(id) on delete cascade,
  weekday int not null check (weekday between 1 and 7), start_time text not null, end_time text not null,
  course_code text not null, course_name text not null, teacher text, kind text default 'Лекц'
);
create table public.bookings (
  id uuid primary key default gen_random_uuid(), room_id text references public.rooms(id) on delete cascade,
  date date not null, start_time text not null, end_time text not null,
  name text not null, student_code text, purpose text, source text default 'web',
  created_at timestamptz default now()
);
create table public.issues (
  id uuid primary key default gen_random_uuid(), room_id text references public.rooms(id) on delete cascade,
  pc_id text references public.pcs(id) on delete set null,
  category text not null, severity text not null default 'дунд', title text not null, summary text,
  suggested_fix text, responsible text, status text not null default 'new' check (status in ('new','progress','done')),
  photo text, reporter text, source text default 'web', ai jsonb, created_at timestamptz default now(), updated_at timestamptz default now()
);
create table public.heartbeats (
  id bigserial primary key, pc_id text references public.pcs(id) on delete cascade,
  cpu_pct numeric, ram_pct numeric, disk_free_gb numeric, created_at timestamptz default now()
);

alter table public.rooms enable row level security;
alter table public.pcs enable row level security;
alter table public.schedule enable row level security;
alter table public.bookings enable row level security;
alter table public.issues enable row level security;
alter table public.heartbeats enable row level security;
create policy read_rooms on public.rooms for select to anon, authenticated using (true);
create policy read_pcs on public.pcs for select to anon, authenticated using (true);
create policy read_schedule on public.schedule for select to anon, authenticated using (true);
create policy read_bookings on public.bookings for select to anon, authenticated using (true);
create policy read_issues on public.issues for select to anon, authenticated using (true);
create policy read_hb on public.heartbeats for select to anon, authenticated using (true);

-- generic write gateway: only callable with the server secret
create or replace function public.app_write(secret text, op text, payload jsonb)
returns jsonb language plpgsql security definer set search_path = public, private as $$
declare r jsonb; ok boolean;
begin
  select exists(select 1 from private.cfg where k='secret' and v=secret) into ok;
  if not ok then raise exception 'forbidden'; end if;
  if op = 'booking.create' then
    insert into bookings(room_id,date,start_time,end_time,name,student_code,purpose,source)
    values (payload->>'room_id',(payload->>'date')::date,payload->>'start_time',payload->>'end_time',
            payload->>'name',payload->>'student_code',payload->>'purpose',coalesce(payload->>'source','web'))
    returning to_jsonb(bookings.*) into r;
  elsif op = 'booking.delete' then
    delete from bookings where id=(payload->>'id')::uuid returning to_jsonb(bookings.*) into r;
  elsif op = 'issue.create' then
    insert into issues(room_id,pc_id,category,severity,title,summary,suggested_fix,responsible,photo,reporter,source,ai)
    values (payload->>'room_id',nullif(payload->>'pc_id',''),payload->>'category',coalesce(payload->>'severity','дунд'),
            payload->>'title',payload->>'summary',payload->>'suggested_fix',payload->>'responsible',payload->>'photo',
            payload->>'reporter',coalesce(payload->>'source','web'),payload->'ai')
    returning to_jsonb(issues.*) into r;
    if nullif(payload->>'pc_id','') is not null and coalesce(payload->>'severity','') in ('өндөр','яаралтай') then
      update pcs set status='broken' where id=payload->>'pc_id' and status='working';
    end if;
  elsif op = 'issue.status' then
    update issues set status=payload->>'status', updated_at=now() where id=(payload->>'id')::uuid returning to_jsonb(issues.*) into r;
    if payload->>'status'='done' and (r->>'pc_id') is not null then
      update pcs set status='working' where id=r->>'pc_id' and not exists
        (select 1 from issues where pc_id=r->>'pc_id' and status<>'done');
    elsif payload->>'status'='progress' and (r->>'pc_id') is not null then
      update pcs set status='repair' where id=r->>'pc_id';
    end if;
  elsif op = 'pc.status' then
    update pcs set status=payload->>'status' where id=payload->>'id' returning to_jsonb(pcs.*) into r;
  elsif op = 'pc.heartbeat' then
    insert into pcs(id,room_id,label,row_no,col_no) values (payload->>'pc_id',coalesce(payload->>'room_id','4C'),payload->>'pc_id',9,1)
      on conflict (id) do nothing;
    update pcs set online=coalesce((payload->>'online')::boolean,true), last_seen=now(),
      hostname=coalesce(payload->>'hostname',hostname), os=coalesce(payload->>'os',os),
      cpu_model=coalesce(payload->>'cpu_model',cpu_model),
      ram_gb=coalesce((payload->>'ram_gb')::numeric,ram_gb), disk_gb=coalesce((payload->>'disk_gb')::numeric,disk_gb),
      cpu_pct=(payload->>'cpu_pct')::numeric, ram_pct=(payload->>'ram_pct')::numeric,
      disk_free_gb=(payload->>'disk_free_gb')::numeric, agent_version=coalesce(payload->>'agent_version',agent_version),
      software=case when payload ? 'software' then payload->'software' else software end
      where id=payload->>'pc_id' returning to_jsonb(pcs.*) into r;
    insert into heartbeats(pc_id,cpu_pct,ram_pct,disk_free_gb) values (payload->>'pc_id',(payload->>'cpu_pct')::numeric,(payload->>'ram_pct')::numeric,(payload->>'disk_free_gb')::numeric);
  elsif op = 'pc.offline_sweep' then
    update pcs set online=false where online and last_seen < now() - interval '90 seconds';
    r := '{}'::jsonb;
  else raise exception 'unknown op %', op;
  end if;
  return r;
end $$;
revoke all on function public.app_write(text,text,jsonb) from public;
grant execute on function public.app_write(text,text,jsonb) to anon, authenticated;

alter publication supabase_realtime add table public.pcs, public.issues, public.bookings;
