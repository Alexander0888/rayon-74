\set ON_ERROR_STOP on
begin;

insert into public.klarys_orders
  (id, marketplace_id, department, delivery_location_id, order_date, delivery_date, status, source_captured_at)
values (-748001, 139, 'RY74', 7636, '2004-02-02', '2004-02-03', 'validated', '2004-02-03');

-- A line imported before approval must not change when the new rule is added.
insert into public.klarys_order_lines
  (id, order_id, product_name, manor_variant, ordered_quantity, ordered_unit_id, status, counting_status, details, source_captured_at)
values (-748001, -748001, 'Avant validation', '00test74', 1, 6, 'accepted', 'active', '{}', '2004-02-03');

insert into public.waste_products (variant, source_name, global_category, category, subcategory, unit, reviewed)
values ('00test74', 'Test catalogue', 'Légumes', 'Test', 'Test', 'PCE', true);
insert into public.klarys_product_categories (manor_variant, category)
values ('00test74', 'Herbes'), ('test74', 'Fruits secs');

insert into public.klarys_order_lines
  (id, order_id, product_name, manor_variant, category_override, ordered_quantity, ordered_unit_id,
   validated_quantity, validated_unit_id, status, counting_status, details, source_captured_at)
select -748000 - n, -748001, label, variant, manual, 1, 6, 1, 6, 'accepted', state, '{}', '2004-02-04'
from (values
  (2, 'Fleur test',           '00test74', null,     'active'),
  (3, 'Fleur test (frais)',   '00test74', null,     'active'),
  (4, 'Choix manuel',         '00test74', 'Olives', 'active'),
  (5, 'Fleur test',           'test74',   null,     'active'),
  (6, 'Fleur test',           'other74',  null,     'active'),
  (7, 'Fleur test',           null,       null,     'active'),
  (8, 'Fleur test annulation','00test74', null,     'cancelled')
) t(n, label, variant, manual, state);

-- Match the ordinary importer: a fresher supplier snapshot updates the source fields only.
insert into public.klarys_order_lines
  (id, order_id, product_name, manor_variant, ordered_quantity, ordered_unit_id, status, counting_status, details, source_captured_at)
select id, order_id, product_name, manor_variant, 2, 6, status, counting_status, details, '2004-02-05'
from public.klarys_order_lines where order_id = -748001
on conflict (id) do update set ordered_quantity = excluded.ordered_quantity, source_captured_at = excluded.source_captured_at
where excluded.source_captured_at > klarys_order_lines.source_captured_at;

do $$
declare
  manager uuid := gen_random_uuid();
  daily jsonb;
  holiday jsonb;
begin
  if exists (select 1 from (values ('anon'), ('authenticated'), ('service_role')) r(name)
             where has_table_privilege(r.name, 'public.klarys_product_categories', 'select, insert, update, delete'))
    or not (select relrowsecurity from pg_class where oid = 'public.klarys_product_categories'::regclass)
  then raise exception 'Order category rules are not private'; end if;

  insert into auth.users (id) values (manager);
  insert into public.rayon_members (user_id, role) values (manager, 'manager');
  perform set_config('request.jwt.claim.sub', manager::text, true);
  set local role authenticated;
  daily := public.get_orders_for_delivery('2004-02-03')->'lines';
  if (daily @> '[
    {"id":-748001,"category":"Légumes","ordered_quantity":2},
    {"id":-748002,"category":"Herbes"},
    {"id":-748003,"category":"Herbes"},
    {"id":-748004,"category":"Olives","ordered_quantity":2},
    {"id":-748005,"category":"Fruits secs"},
    {"id":-748006,"category":null},
    {"id":-748007,"category":null},
    {"id":-748008,"category":"Herbes","counting_status":"cancelled"}
  ]') is not true then raise exception 'Incorrect category in daily orders'; end if;
  holiday := public.get_holiday_orders('2004-02-03', '2004-02-03', false)->'products';
  if (holiday @> '[
    {"product_name":"Fleur test (frais)","category":"Herbes"},
    {"product_name":"Choix manuel","category":"Olives"},
    {"reference":"test74","category":"Fruits secs"}
  ]') is not true or holiday @> '[{"product_name":"Fleur test annulation"}]'
  then raise exception 'Incorrect category or cancellation in holiday orders'; end if;
end;
$$;
rollback;
