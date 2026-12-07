create or replace function public.app_write(secret text, op text, payload jsonb)
returns jsonb language plpgsql security definer set search_path = public, private as $$
declare r jsonb; ok boolean;
begin
  select exists(select 1 from private.cfg where k='secret' and v=secret) into ok;
  if not ok then raise exception 'forbidden'; end if;
  if op = 'issue.create' then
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
      update pcs set status='working' where id=r->>'pc_id' and not exists (select 1 from issues where pc_id=r->>'pc_id' and status<>'done');
    elsif payload->>'status'='progress' and (r->>'pc_id') is not null then
      update pcs set status='repair' where id=r->>'pc_id';
    end if;
  elsif op = 'pc.status' then
    update pcs set status=payload->>'status' where id=payload->>'id' returning to_jsonb(pcs.*) into r;
  elsif op = 'pc.heartbeat' then
    insert into pcs(id,room_id,label,row_no,col_no,seat,is_demo)
      values (payload->>'pc_id',coalesce(payload->>'room_id','4C'),coalesce(payload->>'label',payload->>'pc_id'),
              coalesce((payload->>'row_no')::int,9),coalesce((payload->>'col_no')::int,1),(payload->>'seat')::int,false)
      on conflict (id) do nothing;
    update pcs set online=true, last_seen=now(),
      is_demo=coalesce((payload->>'is_demo')::boolean,false),
      hostname=coalesce(payload->>'hostname',hostname), os=coalesce(payload->>'os',os), platform=coalesce(payload->>'platform',platform),
      cpu_model=coalesce(payload->>'cpu_model',cpu_model),
      ram_gb=coalesce((payload->>'ram_gb')::numeric,ram_gb), disk_gb=coalesce((payload->>'disk_gb')::numeric,disk_gb),
      cpu_pct=(payload->>'cpu_pct')::numeric, ram_pct=(payload->>'ram_pct')::numeric,
      disk_free_gb=(payload->>'disk_free_gb')::numeric, latency_ms=(payload->>'latency_ms')::numeric,
      internet=coalesce((payload->>'internet')::boolean,true), idle_sec=(payload->>'idle_sec')::numeric,
      power=coalesce(payload->>'power','on'),
      agent_version=coalesce(payload->>'agent_version',agent_version),
      tools=case when payload ? 'tools' then payload->'tools' else tools end
      where id=payload->>'pc_id' returning to_jsonb(pcs.*) into r;
  elsif op = 'pc.offline_sweep' then
    update pcs set online=false where online and last_seen < now() - interval '20 seconds';
    r := '{}'::jsonb;
  elsif op = 'command.create' then
    insert into commands(pc_id,action,label,requested_by) values (payload->>'pc_id',payload->>'action',payload->>'label',payload->>'requested_by')
    returning to_jsonb(commands.*) into r;
  elsif op = 'command.claim' then
    with c as (update commands set status='running', started_at=now()
      where pc_id=payload->>'pc_id' and status='queued' returning *)
    select coalesce(jsonb_agg(to_jsonb(c.*)),'[]'::jsonb) into r from c;
  elsif op = 'command.result' then
    update commands set status=payload->>'status', output=left(payload->>'output',4000), finished_at=now()
      where id=(payload->>'id')::uuid returning to_jsonb(commands.*) into r;
  elsif op = 'demo.tick' then
    update pcs set online = (status<>'broken'), last_seen=now(),
      cpu_pct = greatest(1, least(97, coalesce(cpu_pct,10) + (random()*14-7)))::int,
      ram_pct = greatest(20, least(92, coalesce(ram_pct,45) + (random()*6-3)))::int,
      latency_ms = (8 + random()*30)::int,
      idle_sec = case when power='sleep' then idle_sec when idle_sec > 1800 then idle_sec + 5 else (case when random()<0.3 then 0 else coalesce(idle_sec,0)+5 end) end
      where is_demo and room_id = coalesce(payload->>'room_id','4C');
    update pcs set online=false where online and last_seen < now() - interval '20 seconds';
    r := '{}'::jsonb;
  elsif op = 'pc.patch' then
    update pcs set tools = coalesce(payload->'tools', tools), power = coalesce(payload->>'power', power),
      idle_sec = coalesce((payload->>'idle_sec')::numeric, idle_sec), disk_free_gb = coalesce((payload->>'disk_free_gb')::numeric, disk_free_gb)
      where id = payload->>'id' returning to_jsonb(pcs.*) into r;
  else raise exception 'unknown op %', op;
  end if;
  return r;
end $$;
