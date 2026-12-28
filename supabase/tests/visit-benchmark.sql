\set ON_ERROR_STOP on
begin;
-- Only for a disposable local database. All test rows roll back.
do $$
declare
  owner_id uuid:=gen_random_uuid();
  other_id uuid:=gen_random_uuid();
  test_id uuid:=gen_random_uuid();
  report jsonb;
  blocked boolean;
  i integer;
  ids text[] := array['overview','four-m','salads','carrots','onions','roots','cardons','vegetables',
    'tomatoes','olives','herbs','squash','mushrooms','lemons','oranges','clementines','berries','tropical',
    'cart-aisle','cart-mechanism','pears','apples','galaxy','planet','golden-return','stress'];
  times int[] := array[0,3,8,14,18,24,30,36,40,44,48,53,56,60,63,69,75,82,89,95,116,122,127,135,169,173,177];
  parts int[] := array[0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,2,2,2,4,0,0,3,5,2,0];
  measures jsonb:='{"median":20,"peakAt":0,"peak":20,"over":[0,0,0],"fps":50}';
  samples jsonb:='[]';
  dimension integer;
  group_id text;
begin
  delete from visit_benchmark.reports;
  delete from visit_benchmark.monthly;
  delete from visit_benchmark.owner_account;
  insert into auth.users(id) values (owner_id),(other_id);
  for i in 1..26 loop
    dimension:=times[i+1]-times[i];
    group_id:=case when i=26 then 'stress' when i in (20,23,24,25) then 'effect' else 'hall' end;
    samples:=samples||jsonb_build_array(measures||jsonb_build_object('id',ids[i],'kind',group_id,'start',times[i],
      'end',times[i+1],'revision',1,'label',ids[i],'frames',dimension*50,'elapsed',1000*dimension,
      'parts',coalesce((select jsonb_agg(jsonb_build_object('label','Test','metrics',
        measures||'{"frames":50,"elapsed":1000}'::jsonb)) from generate_series(1,parts[i])),'[]'::jsonb)));
  end loop;
  report:=jsonb_build_object(
    'id',test_id,'deviceName','','createdAt',now(),'device','{"gpu":null}'::jsonb,
    'build','{"source":"site","mode":"production","revision":"v1"}'::jsonb,
    'graphics','{}'::jsonb,'display','{"width":1280,"height":800}'::jsonb,'route','1.0',
    'schema',1,'measurement',1,'stressRevision',1,'notice','2026-12-28','duration',177,
    'stages',samples,'series',(select jsonb_agg(jsonb_build_array(t,20,20,t) order by t) from generate_series(0,176) t),
    'summary',jsonb_build_object(
      'hall',measures||'{"frames":5300,"elapsed":106000}'::jsonb,
      'effect',measures||'{"frames":3350,"elapsed":67000}'::jsonb,
      'normal',measures||'{"frames":8650,"elapsed":173000}'::jsonb,
      'stress',measures||'{"frames":200,"elapsed":4000}'::jsonb));
  set local role anon;
  blocked:=false;
  begin perform public.benchmark_submit(report); exception when insufficient_privilege then blocked:=true; end;
  if not blocked then raise exception 'Collector must be off until enabled'; end if;
  reset role;
  insert into visit_benchmark.owner_account(user_id,public_intake) values (owner_id,true);
  set local role anon;
  perform public.benchmark_submit(report);
  perform public.benchmark_submit(report);
  blocked:=false;
  begin perform public.benchmark_history(null); exception when insufficient_privilege then blocked:=true; end;
  if not blocked then raise exception 'Guest has access to history'; end if;
  blocked:=false;
  begin perform 1 from visit_benchmark.reports; exception when insufficient_privilege then blocked:=true; end;
  if not blocked then raise exception 'Direct table access'; end if;
  blocked:=false;
  begin perform public.benchmark_submit(jsonb_set(report,'{build,source}','"development"'));
  exception when insufficient_privilege then blocked:=true; end;
  if not blocked then raise exception 'Unauthorised development upload'; end if;
  reset role;

  perform set_config('request.jwt.claim.sub', other_id::text, true);
  set local role authenticated;
  blocked:=false;
  begin perform public.benchmark_edit(test_id,'{"remove":true}'); exception when insufficient_privilege then blocked:=true; end;
  if not blocked then raise exception 'Non-owner modified a result'; end if;
  blocked:=false;
  begin perform public.benchmark_history(null); exception when insufficient_privilege then blocked:=true; end;
  if not blocked then raise exception 'Non-owner read history'; end if;
  reset role;

  perform set_config('request.jwt.claim.sub', owner_id::text, true);
  set local role authenticated;
  if jsonb_array_length(public.benchmark_history(null))<>1 then raise exception 'Duplicate report'; end if;
  perform public.benchmark_edit(test_id,'{"alias":"Portable","pinned":true}');
  if public.benchmark_history(null)#>>'{0,alias}'<>'Portable' then raise exception 'Alias not saved'; end if;
  blocked:=false;
  begin perform public.benchmark_submit(report#-'{stages,5}'); exception when raise_exception then blocked:=true; end;
  if not blocked then raise exception 'Incomplete test accepted'; end if;
  blocked:=false;
  begin perform public.benchmark_submit(jsonb_set(report,'{device,ip}','"example"')); exception when raise_exception then blocked:=true; end;
  if not blocked then raise exception 'Unapproved data field'; end if;
  perform public.benchmark_submit(jsonb_set(report,'{build,source}','"development"')||jsonb_build_object('id',gen_random_uuid()));
  perform public.benchmark_edit(test_id,'{"remove":true}');
  if jsonb_array_length(public.benchmark_history(null))<>1 then raise exception 'Wrong record deleted'; end if;
  reset role;

  update visit_benchmark.reports set saved_at=now()-interval '25 months';
  if public.benchmark_history(null)<>'[]'::jsonb then raise exception 'Expired test visible'; end if;
  perform visit_benchmark.expire();
  if exists(select from visit_benchmark.reports) or exists(select from visit_benchmark.monthly) then
    raise exception 'Small cohort must be discarded';
  end if;
  insert into visit_benchmark.reports(id,saved_at,payload)
    select gen_random_uuid(),now()-interval '25 months',jsonb_set(report,'{display,width}',to_jsonb(800+j))
    from generate_series(1,20) j;
  perform visit_benchmark.expire();
  if exists(select from visit_benchmark.reports) or not exists(select from visit_benchmark.monthly where tests=20) then
    raise exception 'Incorrect anonymous grouping';
  end if;
end;
$$;
rollback;
