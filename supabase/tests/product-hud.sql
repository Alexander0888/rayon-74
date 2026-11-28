\set ON_ERROR_STOP on
begin;

-- Pin a Wednesday so both history boundaries land on working days.
create or replace function rayon_demo.today()
returns date language sql stable set search_path = '' as $$
  select date '2026-11-25';
$$;

create temporary table hud_deliveries as
select row_number() over (order by offset_days)::integer as id, rayon_demo.today() + offset_days as day, offset_days
from unnest(array[-30, -29, -21, -12, -7, -6, -3, -1, 0, 1, 5]) as offsets(offset_days);

insert into rayon_demo.products (
  id, order_key, waste_name, order_name, category, product_group, subgroup, unit,
  manor_article, manor_variant, internal_ref, gtin, is_bio, ordered_unit_id, currency_id,
  unit_pa, unit_ventes, typical_waste, typical_order, orders_per_week, weekdays, cancel_rate, partial_rate, partial_fraction
) values (
  999999999, jsonb_build_array('hud-history-test', 6, null, null)::text, 'HUD test', 'HUD test', 'Fruits', 'Fruits', 'Fruits', 'PCE',
  'hud-test', 'hud-test', 'hud-test', 'hud-test', false, 6, 2,
  1, 1, 1, 10, 1, array[1, 1, 1, 1, 1, 1], 0, 0, 1
);

insert into rayon_demo.workdays
select day from hud_deliveries where extract(isodow from day) <= 6 on conflict do nothing;
insert into rayon_demo.orders
select 9999900 + id, day, 'HUD test', 0 from hud_deliveries where extract(isodow from day) <= 6;
insert into rayon_demo.order_lines
select 99999900 + f.id, o.id, 999999999, 10, 8,
  case when f.offset_days = -1 then rayon_demo.today() + 1 else least(f.day, rayon_demo.today()) end
from hud_deliveries f join rayon_demo.orders o on o.id = 9999900 + f.id;

insert into public.klarys_orders (id, marketplace_id, department, delivery_location_id, order_date, delivery_date, status, source_captured_at)
select -id, 139, 'RY74', 7636, day - 1, day, 'validated', now() from hud_deliveries;
insert into public.klarys_order_lines (
  id, order_id, product_name, manor_variant, ordered_quantity, ordered_unit_id,
  validated_quantity, validated_unit_id, status, counting_status, details, source_captured_at
)
select -id, -id, 'HUD test', 'hud-history-test', 10, 6,
  case offset_days when -1 then null when 0 then 0 else 8 end, 6, 'accepted', 'active', '{}', now()
from hud_deliveries;

do $$
declare
  current_day date := rayon_demo.today();
  manager_id uuid := gen_random_uuid();
  guest_hud jsonb;
  working_hud jsonb;
  snapshot jsonb;
  confirmed_days date[];
  ordered_days date[];
begin
  insert into auth.users (id) values (manager_id);
  insert into public.rayon_members (user_id, role) values (manager_id, 'manager');

  set local role anon;
  guest_hud := public.get_demo_product_hud('999999999');
  reset role;
  perform set_config('request.jwt.claim.sub', manager_id::text, true);
  set local role authenticated;
  working_hud := public.get_cart_product_hud('999999999');
  reset role;

  foreach snapshot in array array[guest_hud, working_hud] loop
    select array_agg((r->>'day')::date order by r->>'day') filter (where r->>'kind' = 'confirmed'),
      array_agg((r->>'day')::date order by r->>'day') filter (where r->>'kind' = 'ordered')
    into confirmed_days, ordered_days
    from jsonb_array_elements(snapshot->'orders') r;
    if (snapshot->>'today')::date is distinct from current_day
      or confirmed_days is distinct from array[current_day - 29, current_day - 21, current_day - 12, current_day - 7, current_day - 6, current_day]
      or ordered_days is distinct from array[current_day - 29, current_day - 21, current_day - 12, current_day - 7,
        current_day - 6, current_day - 1, current_day, current_day + 1, current_day + 5]
    then raise exception 'Unexpected HUD delivery history: %', snapshot; end if;
  end loop;

  if (select (r->>'quantity')::numeric from jsonb_array_elements(working_hud->'orders') r
      where r->>'day' = current_day::text and r->>'kind' = 'confirmed') is distinct from 0::numeric
  then raise exception 'The working HUD dropped today''s confirmed zero'; end if;
end;
$$;

rollback;
