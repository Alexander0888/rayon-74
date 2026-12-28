-- Opt-in collector for the December tour. An empty owner table is the
-- default: the site cannot collect or read reports before provisioning.
create schema if not exists visit_benchmark;
revoke all on schema visit_benchmark from public, anon, authenticated;

create table visit_benchmark.owner_account (
  singleton boolean primary key default true check (singleton),
  user_id uuid unique not null references auth.users(id) on delete cascade,
  public_intake boolean not null default false
);
create table visit_benchmark.reports (
  id uuid primary key,
  saved_at timestamptz not null default clock_timestamp(),
  payload jsonb not null check (octet_length(payload::text) <= 196608),
  alias text not null default '' check (char_length(alias) <= 60),
  pinned boolean not null default false
);
create index benchmark_chronology on visit_benchmark.reports (saved_at desc, id desc);
create table visit_benchmark.monthly (
  month date not null,
  route text not null,
  tests bigint not null,
  mean_hall_fps numeric not null,
  primary key (month, route)
);

alter table visit_benchmark.owner_account enable row level security;
alter table visit_benchmark.reports enable row level security;
alter table visit_benchmark.monthly enable row level security;
revoke all on all tables in schema visit_benchmark from public, anon, authenticated;

create function public.benchmark_is_owner() returns boolean
language sql security definer stable set search_path = ''
as $$
  select exists(select 1 from visit_benchmark.owner_account where user_id = auth.uid());
$$;

-- No arbitrary text fields inside graphics measurements. This rules out
-- extra identifiers (including IP and request headers) in nested objects.
create function visit_benchmark.check_fields(node jsonb, depth integer default 0) returns void
language plpgsql set search_path = ''
as $$
declare
  k text;
  v jsonb;
begin
  if depth > 9 then raise exception 'Invalid measurement nesting'; end if;
  if jsonb_typeof(node) = 'array' then
    for v in select value from jsonb_array_elements(node) loop
      perform visit_benchmark.check_fields(v, depth+1);
    end loop;
  elsif jsonb_typeof(node) = 'object' then
    for k,v in select key,value from jsonb_each(node) loop
      if k not in (
        'id','deviceName','build','createdAt','device','graphics','display','preparationMs',
        'schema','route','measurement','stressRevision','notice','duration','limited','summary','stages','series',
        'type','os','model','gpu','browser','revision','builtAt','mode','source',
        'width','height','cssWidth','cssHeight','density','fullscreen','orientation','cadence',
        'antialias','samples','toneMapping','exposure','shadowType','shadows','audio',
        'hall','normal','effect','stress','frames','elapsed','fps','median','p95','p99','low','peak',
        'peakAt','over','cpu','calls','triangles','mainCalls','mainTriangles','max','kind','start','end',
        'label','parts','metrics','close','lod','lower','distance','distribution','switches','levels','t','at','from','to'
      ) then raise exception 'Unexpected field'; end if;
      if jsonb_typeof(v)='object' and k not in ('build','device','graphics','display','summary','hall',
          'normal','effect','stress','cpu','gpu','calls','triangles','mainCalls','mainTriangles','close',
          'lod','lower','metrics') then raise exception 'Invalid object'; end if;
      if jsonb_typeof(v)='array' and k not in ('stages','series','over','parts','distance','distribution',
          'switches','levels') then raise exception 'Invalid array'; end if;
      if jsonb_typeof(v) = 'string' then
        if k not in ('id','deviceName','createdAt','route','notice','type','os','model','gpu','browser','revision',
          'builtAt','mode','source','orientation','kind','label','from','to') or char_length(v #>> '{}') > 160
        then raise exception 'Invalid field'; end if;
      else perform visit_benchmark.check_fields(v, depth+1);
      end if;
    end loop;
  elsif jsonb_typeof(node) = 'string' or
    (jsonb_typeof(node) = 'number' and abs((node #>> '{}')::numeric) > 1000000000000)
  then raise exception 'Invalid value'; end if;
end;
$$;

create function visit_benchmark.check_measurement(m jsonb) returns void
language plpgsql set search_path = ''
as $$
begin
  if not coalesce(
    jsonb_typeof(m->'frames')='number' and (m->>'frames')::integer between 1 and 500000 and
    jsonb_typeof(m->'elapsed')='number' and (m->>'elapsed')::numeric > 0 and
    jsonb_typeof(m->'fps')='number' and (m->>'fps')::numeric between .001 and 3000 and
    jsonb_typeof(m->'peakAt')='number' and jsonb_typeof(m->'peak')='number' and
    jsonb_array_length(m->'over')=3 and (m->>'peakAt')::numeric between 0 and 177 and
    abs((m->>'fps')::numeric*(m->>'elapsed')::numeric - (m->>'frames')::integer * 1000) <
       .001*(m->>'elapsed')::numeric + 3, false)
  then raise exception 'Invalid frame totals'; end if;
end;
$$;

create function visit_benchmark.validate(payload jsonb) returns void
language plpgsql set search_path = ''
as $$
declare
  ids constant text[] := array['overview','four-m','salads','carrots','onions','roots','cardons','vegetables',
    'tomatoes','olives','herbs','squash','mushrooms','lemons','oranges','clementines','berries','tropical',
    'cart-aisle','cart-mechanism','pears','apples','galaxy','planet','golden-return','stress'];
  times constant int[] := array[0,3,8,14,18,24,30,36,40,44,48,53,56,60,63,69,75,82,89,95,116,122,127,135,169,173,177];
  i integer := 0;
  s jsonb;
  item jsonb;
  kind text;
  n integer;
  elapsed numeric;
  expected numeric := 0;
  prior numeric := -1;
begin
  if not coalesce(
    jsonb_typeof(payload)='object' and octet_length(payload::text)<=196608 and payload->'schema'='1'::jsonb and
    payload->>'route'='1.0' and payload->'measurement'='1'::jsonb and payload->'stressRevision'='1'::jsonb and
    payload->'duration'='177'::jsonb and payload->>'notice'='2026-12-28' and
    jsonb_typeof(payload->'deviceName')='string' and length(payload->>'deviceName')<=60 and
    jsonb_typeof(payload->'createdAt')='string' and jsonb_typeof(payload->'device')='object' and
    jsonb_typeof(payload#>'{device,gpu}') in ('null','string') and
    jsonb_typeof(payload#>'{build,revision}')='string' and
    jsonb_typeof(payload->'graphics')='object' and jsonb_typeof(payload->'build')='object' and
    payload#>>'{build,source}' in ('site','development') and payload#>>'{build,mode}' in ('dev','production') and
    (payload#>>'{display,width}')::int between 1 and 65536 and
    (payload#>>'{display,height}')::int between 1 and 65536 and
    jsonb_array_length(payload->'stages')=26 and jsonb_array_length(payload->'series') between 26 and 708,false)
    then raise exception 'Incomplete or unsupported report'; end if;
  perform visit_benchmark.check_fields(payload);
  for s in select value from jsonb_array_elements(payload->'stages') loop
    i := i + 1;
    kind := case when i=26 then 'stress' when i in (20,23,24,25) then 'effect' else 'hall' end;
    if not coalesce(s->>'id'=ids[i] and s->>'kind'=kind and (s->>'start')::numeric=times[i]
      and (s->>'end')::numeric=times[i+1] and jsonb_typeof(s->'parts')='array'
      and jsonb_typeof(s->'label')='string' and s->'revision'='1'::jsonb,false)
      then raise exception 'Invalid or missing stage'; end if;
    perform visit_benchmark.check_measurement(s);
    expected := expected+(s->>'elapsed')::numeric;
    if abs(expected-1000*times[i+1])>5000 then raise exception 'Inconsistent stage duration'; end if;
    if jsonb_array_length(s->'parts') <> (case when i in (7,17,18,19,25) then 2
      when i=20 then 4 when i=23 then 3 when i=24 then 5 else 0 end)
      then raise exception 'Missing phase'; end if;
    for item in select value from jsonb_array_elements(s->'parts') loop
      if jsonb_typeof(item->'label') is distinct from 'string' then raise exception 'Invalid phase'; end if;
      perform visit_benchmark.check_measurement(item->'metrics');
    end loop;
    for item in select value from jsonb_each(s) where key in ('lod','lower') and value <> 'null'::jsonb loop
      if jsonb_typeof(item->'levels') is distinct from 'array' or jsonb_typeof(item->'switches') is distinct from 'array'
        then raise exception 'Invalid detail measurements'; end if;
      if exists(select from jsonb_array_elements(item->'levels') v where (v->>'id' in ('near','middle','far')) is not true)
        or exists(select from jsonb_array_elements(item->'switches') v where (v->>'to' in ('near','middle','far')
            and v->>'from' in ('near','middle','far') and jsonb_typeof(v->'t')='number' and jsonb_typeof(v->'at')='number') is not true)
        or (item?'distribution' and jsonb_typeof(item->'distribution')<>'array')
        then raise exception 'Invalid LOD series'; end if;
    end loop;
  end loop;
  if expected < 176999 then raise exception 'Incomplete test'; end if;
  foreach kind in array array['hall','effect','stress','normal'] loop
    s := payload->'summary'->kind;
    perform visit_benchmark.check_measurement(s);
    select sum((value->>'frames')::integer),sum((value->>'elapsed')::numeric)
      into n,elapsed from jsonb_array_elements(payload->'stages')
      where value->>'kind'=kind or (kind='normal' and value->>'kind'<>'stress');
    if (s->>'frames')::integer<>n or abs((s->>'elapsed')::numeric-elapsed)>.05
      then raise exception 'Inconsistent totals'; end if;
  end loop;
  for item in select value from jsonb_array_elements(payload->'series') loop
    if not coalesce(jsonb_array_length(item)=4 and (item->>0)::numeric > prior and
      (item->>0)::numeric between 0 and 177 and (item->>1)::numeric >= 0 and
      (item->>2)::numeric >= (item->>1)::numeric and (item->>3)::numeric between 0 and 177,false)
      then raise exception 'Invalid frame series'; end if;
    prior := (item->>0)::numeric;
  end loop;
  if prior < 173 then raise exception 'Missing stress series'; end if;
end;
$$;

create function public.benchmark_submit(payload jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  run_id uuid;
begin
  if payload#>>'{build,source}' = 'development' then
    if not public.benchmark_is_owner() then raise exception 'Owner required' using errcode='42501'; end if;
  elsif not exists (select 1 from visit_benchmark.owner_account where public_intake) then
    raise exception 'Intake closed' using errcode='42501';
  end if;
  if (select count(*) from (select 1 from visit_benchmark.reports
      where saved_at>now()-interval '1 minute' limit 120) t)>=120 then raise exception 'Try later'; end if;
  run_id := (payload->>'id')::uuid;
  perform visit_benchmark.validate(payload);
  insert into visit_benchmark.reports(id,payload) values (run_id,payload)
    on conflict (id) do nothing;
end;
$$;

create function public.benchmark_history(cursor_id uuid default null) returns jsonb
language plpgsql security definer stable set search_path = ''
as $$
begin
  if not public.benchmark_is_owner() then raise exception 'Owner required' using errcode='42501'; end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('id',id, 'savedAt',saved_at, 'alias',alias,
      'pinned',pinned, 'report',payload) order by saved_at desc,id desc),'[]'::jsonb)
    from (select * from visit_benchmark.reports r where r.saved_at>now()-interval '24 months'
      and (cursor_id is null or (r.saved_at,r.id)<(select k.saved_at,k.id from visit_benchmark.reports k where k.id=cursor_id))
      order by r.saved_at desc,r.id desc limit 20) page
  );
end;
$$;

create function public.benchmark_edit(run_id uuid,changes jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.benchmark_is_owner() then raise exception 'Owner required' using errcode='42501'; end if;
  if changes = '{"remove":true}'::jsonb then
    delete from visit_benchmark.reports where id=run_id;
  elsif jsonb_typeof(changes)='object' and changes - array['alias','pinned']='{}'::jsonb and
    (not (changes?'alias') or jsonb_typeof(changes->'alias')='string') and
    (not (changes?'pinned') or jsonb_typeof(changes->'pinned')='boolean') then
    update visit_benchmark.reports set alias=coalesce(btrim(changes->>'alias'),alias),
      pinned=coalesce((changes->>'pinned')::boolean,pinned)
      where id=run_id and saved_at>now()-interval '24 months';
  else raise exception 'Invalid change'; end if;
  if not found then raise exception 'Unknown report'; end if;
end;
$$;

-- Run as the database operator. No account, IP, private label, precise date
-- or hardware fields leave the expired set. Drop small or uniform cohorts.
create function visit_benchmark.expire() returns void
language sql set search_path = ''
as $$
  with expired as (
    delete from visit_benchmark.reports where saved_at<=now()-interval '24 months'
    returning saved_at,payload
  ), groups as (
    select date_trunc('month',saved_at at time zone 'UTC')::date as month, payload->>'route' as route,
      count(*) as tests, round(avg((payload#>>'{summary,hall,fps}')::numeric)) as mean_hall_fps
    from expired group by 1,2 having count(*)>=20 and
      count(distinct (payload#>>'{device,os}',payload#>>'{display,width}',payload#>>'{display,height}'))>=5
  )
  insert into visit_benchmark.monthly as m select * from groups
  on conflict (month,route) do update set tests=m.tests+excluded.tests,
    mean_hall_fps=round((m.mean_hall_fps*m.tests+excluded.mean_hall_fps*excluded.tests)/(m.tests+excluded.tests));
$$;

revoke all on all functions in schema visit_benchmark from public, anon, authenticated;
revoke all on function public.benchmark_submit(jsonb), public.benchmark_history(uuid),
  public.benchmark_edit(uuid,jsonb), public.benchmark_is_owner() from public, anon, authenticated;
grant execute on function public.benchmark_submit(jsonb) to anon, authenticated;
grant execute on function public.benchmark_history(uuid), public.benchmark_edit(uuid,jsonb),
  public.benchmark_is_owner() to authenticated;

-- This migration is not installed by a frontend build. After an operator
-- deploys it, use the pg_cron extension installed by the demo migrations.
-- The history function also enforces the cutoff between maintenance runs.
do $$
begin
  if exists (select from pg_catalog.pg_extension where extname='pg_cron') then
    perform cron.schedule('visit-benchmark-retention','17 3 * * *','select visit_benchmark.expire()');
  end if;
end;
$$;
