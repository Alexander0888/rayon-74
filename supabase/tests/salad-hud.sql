\set ON_ERROR_STOP on
begin;

-- Run on a freshly migrated local stack. The fixtures and generated demo history roll back.
create or replace function rayon_demo.today()
returns date language sql stable set search_path = '' as $$
  select date '2054-11-29';
$$;

create temporary table salad_deliveries as
select -7400 - row_number() over (order by n) as id, rayon_demo.today() + n as day, n
from unnest(array[-30, -29, -6, -5, -4, -1, 0, 1]) n;

insert into public.klarys_orders (id, marketplace_id, department, delivery_location_id, order_date, delivery_date, status, source_captured_at)
select id, 139, 'RY74', 7636, day - 1, day, 'validated', now() from salad_deliveries;

with sources as (
  select * from rayon_demo.salad_hud_order_variants
  union all values ('extra', '10004321858', 10, 6)
), shipments as (
  select d.*, s.*, case when d.n = -1 then null when s.alias = 'salad-iceberg' and d.n = -5 then 2 else 1 end as confirmed,
    case when s.alias = 'salad-iceberg' and d.n = -5 then 6 else 7 end as confirmed_unit
  from salad_deliveries d cross join sources s
  where case when s.alias <> 'salad-romaine' then d.n in (-30, -29, -5, 0, 1)
    when s.pack_unit = 6 then d.n = -6 else d.n in (-4, -1) end
)
insert into public.klarys_order_lines (
  id, order_id, product_name, manor_variant, ordered_quantity, ordered_unit_id, per_box, package_quantity_unit_id,
  validated_quantity, validated_unit_id, status, counting_status, details, source_captured_at
)
select -74000 - row_number() over (), id, alias, order_variant, 1, 7, pack, pack_unit, confirmed, confirmed_unit,
  'accepted', 'active', '{}'::jsonb, now() from shipments
union all
select -74999, id, 'Concombre Nostrano', '10001764710', 99, 7, 5, 5, null, null,
  'cancelled', 'cancelled', '{}', now() from salad_deliveries where n = -5;

create temporary table salad_waste_sources as
select alias, waste_variant, waste_name,
  case when alias in ('salad-radicchio', 'salad-swiss-cucumber', 'salad-mini-cucumber') then 'KG' else 'PCE' end as unit,
  case when alias = 'salad-romaine' then 2 else row_number() over (partition by alias order by waste_variant) end as quantity
from rayon_demo.salad_hud_waste_pairs;

insert into salad_waste_sources values
  ('extra', '10003650174', 'Sylvain & Feuille de chên', 'PCE', 99),
  ('extra', '10001786977', 'TP Iceberg IMP', 'PCE', 99),
  ('extra', '10001786313', 'Autre libellé', 'KG', 99),
  ('extra', '99900000000', 'Concombre Nostr Concombre', 'KG', 99);

insert into public.waste_products (variant, source_name, global_category, category, subcategory, unit, reviewed)
select waste_variant, waste_name, 'Légumes', 'Légumes', alias, unit, true from salad_waste_sources;

insert into public.waste_imports (filename, fingerprint, covered_from, covered_to, source_row_count,
  skipped_row_count, daily_row_count, quantity, pa, ventes)
select 'salad-fixtures', lpad(n::text, 64, '0'), rayon_demo.today() + lo, rayon_demo.today() + hi, 0, 0, 0, 0, 0, 0
from (values (1, -29, -29), (2, -6, -4), (3, -2, -2), (4, 0, 0)) as coverage(n, lo, hi);

insert into public.waste_daily (recorded_on, product_id, import_id, scan_count, quantity, pa, ventes)
select d.day, w.id, i.id, 1, -s.quantity, -s.quantity, -2 * s.quantity
from salad_deliveries d join public.waste_imports i on d.day between i.covered_from and i.covered_to
cross join salad_waste_sources s
join public.waste_products w on (w.variant, w.source_name) = (s.waste_variant, s.waste_name)
where case when s.alias = 'salad-romaine' then d.n in (-6, -4) else d.n in (-29, -5, 0) end;

select rayon_demo.generate_history();

do $$
declare
  manager_id uuid := gen_random_uuid();
  employee_id uuid := gen_random_uuid();
  snapshot jsonb;
  employee_snapshot jsonb;
  demo jsonb;
begin
  if (select count(*) from rayon_demo.salad_hud_products) <> 17
    or (select count(*) from rayon_demo.salad_hud_order_variants) <> 23
    or (select count(*) from rayon_demo.salad_hud_reviewed_waste) <> 20
    or (select count(*) from rayon_demo.salad_hud_order_variants s join rayon_demo.products p
      on p.order_key::jsonb = jsonb_build_array(s.order_variant, 7, s.pack, s.pack_unit)) <> 23
    or (select count(*) from rayon_demo.salad_hud_reviewed_waste s join rayon_demo.products p on p.waste_product_id = s.id) <> 20
  then raise exception 'Incorrect salad source counts'; end if;

  insert into auth.users (id) values (manager_id), (employee_id);
  insert into public.rayon_members (user_id, role) values (manager_id, 'manager'), (employee_id, 'employee');

  set local role anon;
  demo := public.get_demo_product_hud('salad-romaine');
  reset role;
  if demo->>'wasteUnit' is distinct from 'PCE' or demo::text like '%10004218377%'
    or has_function_privilege('anon', 'public.get_cart_product_hud(text,date)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.get_demo_product_hud(text,date)', 'EXECUTE')
  then raise exception 'Incorrect guest access to salad history'; end if;

  perform set_config('request.jwt.claim.sub', employee_id::text, true);
  set local role authenticated;
  employee_snapshot := public.get_cart_product_hud('salad-romaine');
  reset role;

  perform set_config('request.jwt.claim.sub', manager_id::text, true);
  set local role authenticated;
  snapshot := public.get_cart_product_hud('salad-romaine');
  reset role;
  if employee_snapshot is null or employee_snapshot is distinct from snapshot then
    raise exception 'Employee must see the same working HUD as the manager';
  end if;
  if snapshot->'orders' is distinct from '[
    {"day":"2054-11-23","kind":"confirmed","unit":"PCE","quantity":8},
    {"day":"2054-11-23","kind":"ordered","unit":"PCE","quantity":8},
    {"day":"2054-11-25","kind":"confirmed","unit":"KG","quantity":5},
    {"day":"2054-11-25","kind":"ordered","unit":"KG","quantity":5},
    {"day":"2054-11-28","kind":"ordered","unit":"KG","quantity":5},
    {"day":"2054-11-28","kind":"pending","unit":"KG","quantity":5}
  ]'::jsonb or snapshot->'waste' is distinct from '[
    {"day":"2054-11-23","unit":"PCE","quantity":2}, {"day":"2054-11-25","unit":"PCE","quantity":2}
  ]'::jsonb or snapshot->'wasteDays' is distinct from '["2054-10-31","2054-11-23","2054-11-24","2054-11-25","2054-11-27","2054-11-29"]'::jsonb
  then raise exception 'Incorrect romaine amounts, confirmation stage or waste coverage'; end if;
end;
$$;

create temporary table salad_snapshots as
select p.alias, h.mode, h.data from rayon_demo.salad_hud_products p
cross join lateral (values ('demo', public.get_demo_product_hud(p.alias, rayon_demo.today())),
  ('working', public.get_cart_product_hud(p.alias, rayon_demo.today()))) h(mode, data);

create temporary table salad_report_rows as
with delivery_report as (
  select d.day, l.* from salad_deliveries d
  cross join lateral jsonb_to_recordset(public.get_orders_for_delivery(d.day)->'lines')
    as l(manor_variant text, counting_status text, per_box numeric, ordered_quantity numeric, package_quantity_unit_id integer)
), demo_orders as (
  select s.alias, l.* from rayon_demo.salad_hud_order_variants s
  join rayon_demo.products p on p.order_key::jsonb = jsonb_build_array(s.order_variant, 7, s.pack, s.pack_unit)
  cross join lateral jsonb_to_recordset(public.get_demo_orders(rayon_demo.today() - 29, rayon_demo.today(), p.manor_variant)->'lines')
    as l(day date, product_id integer, counting_status text, per_box numeric, ordered_quantity numeric, package_quantity_unit_id integer)
  where l.product_id = p.id
)
select 'working'::text as mode, 'orders'::text as kind, s.alias, l.day,
  case l.package_quantity_unit_id when 5 then 'KG' else 'PCE' end as unit, l.ordered_quantity * l.per_box as quantity
from delivery_report l join rayon_demo.salad_hud_order_variants s on l.manor_variant = s.order_variant
where l.counting_status = 'active'
union all
select 'demo', 'orders', alias, day, case package_quantity_unit_id when 5 then 'KG' else 'PCE' end, ordered_quantity * per_box
from demo_orders where counting_status = 'active'
union all
select 'working', 'waste', s.alias, w.recorded_on, c.unit, -w.quantity
from salad_waste_sources s join public.waste_products c on (c.variant, c.source_name) = (s.waste_variant, s.waste_name)
join public.waste_daily w on w.product_id = c.id where s.alias <> 'extra'
union all
select 'demo', 'waste', s.alias, w.day, c.unit, w.quantity
from salad_waste_sources s join public.waste_products c on (c.variant, c.source_name) = (s.waste_variant, s.waste_name)
join rayon_demo.products p on p.waste_product_id = c.id
join rayon_demo.visible_waste w on w.product_id = p.id where s.alias <> 'extra';

do $$
declare
  mismatch record;
  examples record;
begin
  with expected as (
    select mode, kind, alias, unit, period, sum(quantity) as quantity from salad_report_rows
    cross join (values (7), (30)) periods(period)
    where day between rayon_demo.today() - period + 1 and rayon_demo.today() and extract(isodow from day) <= 6
    group by 1,2,3,4,5
  ), actual as (
    select mode, section.kind, alias, line.unit, period, sum(line.quantity) as quantity from salad_snapshots
    cross join (values ('orders'), ('waste')) section(kind)
    cross join lateral jsonb_to_recordset(data->section.kind) line(day date, kind text, unit text, quantity numeric)
    cross join (values (7), (30)) periods(period)
    where line.day between rayon_demo.today() - period + 1 and rayon_demo.today() and extract(isodow from line.day) <= 6
      and (section.kind = 'waste' or line.kind = 'ordered')
    group by 1,2,3,4,5
  )
  select * into mismatch from (
    (select * from expected except select * from actual)
    union all
    (select * from actual except select * from expected)
  ) differences limit 1;
  if found then raise exception 'HUD total differs from the report: %', mismatch; end if;

  if not exists (
    select 1 from salad_snapshots s where s.alias = 'salad-iceberg' and s.mode = 'working'
      and s.data->'orders' @> jsonb_build_array(jsonb_build_object('day', rayon_demo.today() - 5,
        'kind', 'confirmed', 'unit', 'PCE', 'quantity', 2))
  ) then raise exception 'The HUD used the ordered boxes instead of the two confirmed pieces'; end if;

  for examples in select * from (values
    ('salad-swiss-cucumber', 'KG', 10, 3), ('salad-oakleaf', 'PCE', 8, 3),
    ('salad-mini-cucumber', 'KG', 5, 1), ('salad-cucumber', 'PCE', 24, 1), ('salad-bio-cucumber', 'PCE', 12, 1),
    ('salad-little-gem', 'PCE', 10, 1), ('salad-iceberg', 'PCE', 10, 1)
  ) t(alias, unit, ordered, wasted) loop
    if not exists (
      select 1 from salad_snapshots s where s.mode = 'working' and s.alias = examples.alias
        and s.data->>'wasteUnit' = examples.unit
        and (select jsonb_agg(jsonb_build_array(l.unit, l.quantity)) from jsonb_to_recordset(s.data->'orders')
          l(day date, kind text, unit text, quantity numeric) where day = rayon_demo.today() - 5 and kind = 'ordered')
          = jsonb_build_array(jsonb_build_array(examples.unit, examples.ordered))
        and (select jsonb_agg(jsonb_build_array(l.unit, l.quantity)) from jsonb_to_recordset(s.data->'waste')
          l(day date, unit text, quantity numeric) where day = rayon_demo.today() - 5)
          = jsonb_build_array(jsonb_build_array(examples.unit, examples.wasted))
    ) then raise exception 'Unexpected order or waste amount for %', examples.alias; end if;
  end loop;

  update public.waste_products set reviewed = false where (variant, source_name) = ('10003632184', 'Laitue Romaine CH');
  if (public.get_cart_product_hud('salad-romaine')->'wasteDays') is distinct from '[]'::jsonb
    or (public.get_demo_product_hud('salad-romaine')->'wasteDays') is distinct from '[]'::jsonb
  then raise exception 'Unreviewed waste appears in a salad HUD'; end if;
end;
$$;

rollback;
