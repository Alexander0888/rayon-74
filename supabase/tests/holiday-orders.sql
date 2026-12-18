\set ON_ERROR_STOP on
begin;

create or replace function rayon_demo.today()
returns date language sql stable set search_path = '' as $$ select date '2002-12-08'; $$;

insert into public.klarys_imports values ('RY74', 7636, '2001-12-01', '2001-12-03', now());
insert into public.klarys_orders (id, marketplace_id, department, delivery_location_id, order_date, delivery_date, status, source_captured_at)
values (-7401201, 139, 'RY74', 7636, '2001-11-30', '2001-12-02', 'validated', now());
insert into public.klarys_order_lines (id, order_id, product_name, manor_variant, ordered_quantity, ordered_unit_id,
  per_box, package_quantity_unit_id, validated_quantity, validated_unit_id, status, counting_status, details, source_captured_at)
select -7401200 - n, -7401201, 'Mandarine test', 'holiday-test-variant', 50, 7, pack, 5, quantity, unit, 'accepted', status,
  case when n = 3 then '{"is_bio":true}'::jsonb else '{}'::jsonb end, now()
from (values
  (1, 5, 3, 7, 'active'), (2, 5, 2, 7, 'active'), (3, 8, 1, 7, 'active'),
  (4, 5, 4, 6, 'active'), (5, 5, 2.5, 5, 'active'), (6, 5, null, null, 'active'),
  (7, 5, 40, 7, 'cancelled'), (8, 5, 21, 7, 'unclassified')
) f(n, pack, quantity, unit, status);

-- Only this line gets the confirmed category, even for identical variants.
update public.klarys_order_lines set category_override = 'Olives' where id = -7401203;

insert into public.klarys_orders (id, marketplace_id, department, delivery_location_id, order_date, delivery_date, status, source_captured_at)
values (-7401202, 139, 'RY74', 7636, '2002-12-07', '2002-12-09', 'ordered', now());
insert into public.klarys_order_lines (id, order_id, product_name, manor_variant, ordered_quantity, ordered_unit_id,
  validated_quantity, validated_unit_id, status, counting_status, details, source_captured_at)
select -7401220 - n, -7401202, 'Prévision test', 'holiday-future', ordered, order_unit, confirmed, conf_unit, 'accepted', status, '{}', now()
from (values (1, 12, 7, null, null, 'active'), (2, 10, 7, 4, 7, 'active'),
  (3, 10, 7, 0, 7, 'active'), (4, 7, 7, 5, 6, 'active'), (5, 100, 7, null, null, 'cancelled')
) f(n, ordered, order_unit, confirmed, conf_unit, status);

insert into rayon_demo.months values ('2001-12-01', true);
insert into rayon_demo.workdays values ('2001-12-02');
insert into rayon_demo.products (id, waste_name, order_name, category, product_group, subgroup, unit,
  manor_article, manor_variant, internal_ref, gtin, is_bio, ordered_unit_id, per_box, package_quantity_unit_id, currency_id,
  unit_pa, unit_ventes, typical_waste, typical_order, orders_per_week, weekdays, cancel_rate, partial_rate, partial_fraction)
values (9999912, 'Démo', 'Orange démo', 'Fruits', 'Oranges', 'Oranges', 'KG',
  '913', '912', '911', '910', true, 7, 6, 5, 2, 1, 2, 1, 4, 3, array[1,1,1,1,1,1], 0, 0, 1);
insert into rayon_demo.orders values (9999912, '2001-12-02', 'Fruits', 1);
insert into rayon_demo.order_lines values (99999912, 9999912, 9999912, 12, 9, '2001-12-01');
insert into rayon_demo.months values ('2002-12-01', true);
insert into rayon_demo.workdays values ('2002-12-09');
insert into rayon_demo.orders values (9999913, '2002-12-09', 'Fruits', 1);
insert into rayon_demo.order_lines values (99999913, 9999913, 9999912, 10, 6, '2002-12-09');

do $$
declare
  manager uuid := gen_random_uuid();
  result jsonb;
begin
  set local role anon;
  result := public.get_holiday_orders('2001-12-01', '2001-12-04', true);
  if public.get_holiday_orders('2001-12-01', '2001-12-04', false) is not null
    or jsonb_array_length(result->'products') is distinct from 1
    or not (result->'products' @> '[{"product_name":"Orange démo","is_bio":true,"unit":7,"quantities":{"2001-12-02":9}}]')
    or not (public.get_demo_orders('2001-12-02', '2001-12-02')->'totals' @> '[["Fruits","confirmed",7,9]]')
  then raise exception 'Guest report differs from the synthetic archive'; end if;
  result := public.get_holiday_orders('2002-12-09', '2002-12-09', true);
  if not (result->'products' @> '[{"quantities":{},"pending_quantities":{"2002-12-09":10}}]')
    or result->>'last_planned' is distinct from '2002-12-09'
  then raise exception 'Future synthetic confirmation was exposed'; end if;
  reset role;
  set local role authenticated;
  if public.get_holiday_orders('2001-12-01', '2001-12-04', false) is not null
  then raise exception 'Non-manager received working orders'; end if;
  reset role;
  insert into auth.users (id) values (manager);
  insert into public.rayon_members (user_id, role) values (manager, 'manager');
  perform set_config('request.jwt.claim.sub', manager::text, true);
  set local role authenticated;
  result := public.get_holiday_orders('2001-12-01', '2001-12-04', false);
  if (select sum(l.validated_quantity)
      from jsonb_to_recordset(public.get_orders_for_delivery('2001-12-02')->'lines')
        l(counting_status text, validated_unit_id int, validated_quantity numeric)
      where l.counting_status = 'active' and l.validated_unit_id = 7) is distinct from 6
  then raise exception 'Sunday confirmations differ in the general order history'; end if;
  if public.get_holiday_orders('2001-12-01', '2001-12-04', true) is not null
  then raise exception 'Manager received guest data'; end if;
  if (result->'days') is distinct from '["2001-12-01","2001-12-02","2001-12-03"]'::jsonb
  then raise exception 'Missing dates were counted as covered, or an imported zero was lost'; end if;
  if jsonb_array_length(result->'products') <> 4 or not (result->'products' @> '[
    {"per_box":5,"category":null,"is_bio":false,"unit":7,"quantities":{"2001-12-02":5}},
    {"per_box":8,"category":"Olives","is_bio":true,"unit":7,"quantities":{"2001-12-02":1}},
    {"unit":6,"quantities":{"2001-12-02":4}},
    {"unit":5,"quantities":{"2001-12-02":2.5}}]'::jsonb)
  then raise exception 'Confirmed amounts, packing or units differ from Klarys'; end if;
  if not (public.get_orders_for_delivery('2001-12-02')->'lines' @> '[
    {"id":-7401203,"category":"Olives","product_name":"Mandarine test"},
    {"id":-7401202,"category":null}]')
  then raise exception 'Line category differs between the two order reports'; end if;
  result := public.get_holiday_orders('2002-12-09', '2002-12-09', false);
  if jsonb_array_length(result->'products') <> 2 or not (result->'products' @> '[
    {"unit":7,"quantities":{"2002-12-09":4},"pending_quantities":{"2002-12-09":12}},
    {"unit":6,"quantities":{"2002-12-09":5},"pending_quantities":{}}]')
    or (result->>'last_planned')::date < date '2002-12-09'
  then raise exception 'Fallback replaced a confirmation or counted cancelled orders'; end if;
end;
$$;

rollback;
