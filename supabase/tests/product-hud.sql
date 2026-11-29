\set ON_ERROR_STOP on
begin;

create or replace function rayon_demo.today()
returns date language sql stable set search_path = '' as $$
  select date '2026-11-29';
$$;

truncate public.klarys_order_lines, public.klarys_orders, public.klarys_imports, public.waste_daily, public.waste_imports;

create temporary table hud_deliveries as
select * from (values
  (1, date '2026-10-23', 18, 12, 'active'),
  (2, date '2026-11-15', 84, 72, 'active'),
  (3, date '2026-11-28', 24, 18, 'active'),
  (4, date '2026-11-18', 33, 0, 'active'),
  (5, date '2026-11-17', 100, null, 'active'),
  (6, date '2026-11-19', 7, 7, 'cancelled'),
  (7, date '2026-11-30', 99, 99, 'active'),
  (8, date '2026-09-16', 10, 2, 'active')
) f(id, day, ordered, validated, counting_status);

create temporary table hud_disposals as
select * from (values (date '2026-09-18', 1), (date '2026-11-08', 1), (date '2026-11-21', 45)) f(day, quantity);

insert into public.waste_products (variant, source_name, global_category, category, subcategory, unit, reviewed)
values ('hud-history-test', 'HUD test', 'Fruits', 'Fruits', 'Fruits', 'PCE', true);

insert into rayon_demo.products (
  id, order_key, waste_product_id, waste_name, order_name, category, product_group, subgroup, unit,
  manor_article, manor_variant, internal_ref, gtin, is_bio, ordered_unit_id, currency_id,
  unit_pa, unit_ventes, typical_waste, typical_order, orders_per_week, weekdays, cancel_rate, partial_rate, partial_fraction
)
select 999999999, jsonb_build_array('hud-history-test', 6, null, null)::text, id, source_name, source_name, 'Fruits', 'Fruits', 'Fruits', 'PCE',
  'hud-test', 'hud-test', 'hud-test', 'hud-test', false, 6, 2,
  1, 1, 1, 10, 1, array[1, 1, 1, 1, 1, 1], 0, 0, 1
from public.waste_products where variant = 'hud-history-test';

insert into public.waste_imports (filename, fingerprint, covered_from, covered_to, source_row_count,
  skipped_row_count, daily_row_count, quantity, pa, ventes, imported_at)
values ('hud-fixture', repeat('f', 64), '2026-09-01', '2026-11-21', 3, 0, 3, -47, -47, -47, '2026-11-29 09:00+01');

insert into public.waste_daily (recorded_on, product_id, import_id, scan_count, quantity, pa, ventes)
select f.day, p.id, i.id, 1, -f.quantity, -f.quantity, -f.quantity
from hud_disposals f cross join public.waste_products p cross join public.waste_imports i where p.variant = 'hud-history-test';

insert into public.klarys_orders (id, marketplace_id, department, delivery_location_id, order_date, delivery_date, status, source_captured_at)
select -id, 139, 'RY74', 7636, day - 2, day, 'validated', now() from hud_deliveries;
insert into public.klarys_order_lines (
  id, order_id, product_name, manor_variant, ordered_quantity, ordered_unit_id,
  validated_quantity, validated_unit_id, status, counting_status, details, source_captured_at
)
select -id, -id, 'HUD test', 'hud-history-test', ordered, 6,
  validated, case when validated is not null then 6 end, 'accepted', counting_status, '{}', now()
from hud_deliveries;

-- These dates are in a planned delivery export and have yet to arrive in Zurich.
insert into public.klarys_imports values ('RY74', 7636, '2026-11-30', '2026-12-02', now());

insert into rayon_demo.months values ('2026-09-01', true), ('2026-10-01', true), ('2026-11-01', true)
on conflict (starts_on) do update set orders_ready = excluded.orders_ready;
insert into rayon_demo.workdays select day from hud_deliveries union select day from hud_disposals on conflict do nothing;
insert into rayon_demo.waste select day, 999999999, quantity from hud_disposals;
insert into rayon_demo.orders select 9999900 + id, day, 'HUD test', 0 from hud_deliveries;
insert into rayon_demo.order_lines
select 99999900 + id, 9999900 + id, 999999999, ordered,
  case when counting_status = 'active' then coalesce(validated, ordered) end,
  case when counting_status = 'active' then case when validated is null then date '2026-11-30' else day end end
from hud_deliveries;

do $$
declare
  manager_id uuid := gen_random_uuid();
  scenario record;
  snapshot jsonb;
  working jsonb;
  demo jsonb;
  discarded numeric;
  received numeric;
begin
  insert into auth.users (id) values (manager_id);
  insert into public.rayon_members (user_id, role) values (manager_id, 'manager');
  perform set_config('request.jwt.claim.sub', manager_id::text, true);

  set local role authenticated;
  snapshot := public.get_cart_product_hud('999999999');
  if (snapshot->>'today', snapshot->>'periodEnd', snapshot->>'wasteThrough', snapshot->>'ordersThrough')
      is distinct from ('2026-11-29', '2026-11-21', '2026-11-21', '2026-11-28')
    or public.get_cart_product_hud('salad-iceberg')->>'periodEnd' is distinct from snapshot->>'periodEnd'
    or not snapshot->'wasteDays' ? '2026-11-08'
    or not snapshot->'orderDays' ? '2026-11-15'
  then raise exception 'Incorrect scope, import coverage or data dates in the HUD: %', snapshot; end if;
  reset role;

  for scenario in select * from (values
    (null::date, date '2026-11-21', 30, 46, 84, 54.8),
    (null::date, date '2026-11-21', 7, 45, 72, 62.5),
    (date '2026-11-28', date '2026-11-28', 30, 46, 90, 51.1),
    (date '2026-10-25', date '2026-10-25', 7, 0, 12, 0),
    (date '2026-09-18', date '2026-09-18', 7, 1, 2, 50),
    (date '2026-11-30', date '2026-11-30', 30, 46, 90, 51.1)
  ) f(requested, ending, days, discarded, received, rate) loop
    set local role authenticated;
    working := public.get_cart_product_hud('999999999', scenario.requested);
    reset role;
    set local role anon;
    demo := public.get_demo_product_hud('999999999', scenario.ending);
    reset role;

    foreach snapshot in array array[working, demo] loop
      select coalesce(sum(r.quantity), 0) into discarded from jsonb_to_recordset(snapshot->'waste') r(day date, quantity numeric)
      where r.day between scenario.ending - scenario.days + 1 and scenario.ending;
      select sum(r.quantity) into received from jsonb_to_recordset(snapshot->'orders') r(day date, kind text, quantity numeric)
      where r.day between scenario.ending - scenario.days + 1 and scenario.ending and r.kind = 'confirmed';
      if (snapshot->>'periodEnd')::date is distinct from scenario.ending
        or discarded is distinct from scenario.discarded or received is distinct from scenario.received
        or round(100 * discarded / nullif(received, 0), 1) is distinct from scenario.rate
      then raise exception 'Wrong HUD sums for %, %: discarded %, received %', scenario.ending, scenario.days, discarded, received; end if;
    end loop;
  end loop;

  foreach snapshot in array array[working, demo] loop
    if not snapshot->'orders' @> '[{"day":"2026-11-18","kind":"confirmed","quantity":0}]'::jsonb
      or not snapshot->'orders' @> '[{"day":"2026-11-17","kind":"pending","quantity":100}]'::jsonb
      or not snapshot->'orders' @> '[{"day":"2026-11-30","kind":"ordered","quantity":99}]'::jsonb
      or exists (select 1 from jsonb_array_elements(snapshot->'orders') r where r->>'day' = '2026-11-19')
    then raise exception 'Incorrect zero, pending, cancelled or future deliveries: %', snapshot->'orders'; end if;
  end loop;

  insert into public.waste_imports (filename, fingerprint, covered_from, covered_to, source_row_count,
    skipped_row_count, daily_row_count, quantity, pa, ventes)
  values ('empty-waste-report', repeat('e', 64), '2026-11-22', '2026-11-29', 0, 0, 0, 0, 0, 0);

  set local role authenticated;
  snapshot := public.get_cart_product_hud('999999999');
  if (snapshot->>'periodEnd', snapshot->>'wasteThrough', snapshot->>'ordersThrough')
      is distinct from ('2026-11-28', '2026-11-29', '2026-11-28')
    or not snapshot->'wasteDays' ? '2026-11-22'
  then raise exception 'Waste cover from an empty report or default when Klarys is behind is incorrect'; end if;
  reset role;

  insert into public.klarys_imports values ('RY74', 7636, '2026-11-29', '2026-12-02', now());
  set local role authenticated;
  snapshot := public.get_cart_product_hud('999999999');
  if (snapshot->>'periodEnd', snapshot->>'ordersThrough') is distinct from ('2026-11-29', '2026-11-29')
    or not snapshot->'orderDays' ? '2026-11-29'
  then raise exception 'Coverage from an empty Klarys export was ignored'; end if;
  reset role;

  truncate public.waste_daily, public.waste_imports;
  set local role authenticated;
  snapshot := public.get_cart_product_hud('999999999', date '2026-09-18');
  if snapshot->>'wasteThrough' is not null or snapshot->>'periodEnd' is distinct from '2026-09-18'
  then raise exception 'Manual date failed without any waste imports'; end if;
  reset role;
end;
$$;

rollback;
