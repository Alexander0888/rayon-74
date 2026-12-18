-- A manager's choice applies only to the imported lines, outside the supplier payload.
alter table public.klarys_order_lines
  add column category_override text check (
    category_override in ('Légumes', 'Fruits', '4e gamme', 'Herbes', 'Olives', 'Fruits secs')
  );

-- The two deployed versions of the daily report differ in their Sunday filters.
-- Preserve each installation's calendar, permissions and response format.
do $migration$
declare
  daily text := pg_catalog.pg_get_functiondef('public.get_orders_for_delivery(date)'::regprocedure);
  holiday text := pg_catalog.pg_get_functiondef('public.get_holiday_orders(date,date,boolean)'::regprocedure);
begin
  if position('l.product_name, catalog.category, l.internal_ref' in daily) > 0 then
    daily := replace(daily, 'l.product_name, catalog.category, l.internal_ref',
      'l.product_name, coalesce(l.category_override, catalog.category) as category, l.internal_ref');
  elsif position('''category'', catalog.category,' in daily) > 0 then
    daily := replace(daily, '''category'', catalog.category,',
      '''category'', coalesce(line.category_override, catalog.category),');
  else
    raise exception 'Unexpected category expression in get_orders_for_delivery';
  end if;
  if position('l.product_name, c.category, c.product_group,' in holiday) = 0 then
    raise exception 'Unexpected category expression in get_holiday_orders';
  end if;
  holiday := replace(holiday, 'l.product_name, c.category, c.product_group,',
    'l.product_name, coalesce(l.category_override, c.category) as category, c.product_group,');
  execute daily;
  execute holiday;
end;
$migration$;
