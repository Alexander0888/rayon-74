-- A whole delivery period in one response. Keep pack sizes and confirmation units separate.
create or replace function public.get_holiday_orders(p_from date, p_to date, p_demo boolean)
returns jsonb language plpgsql stable strict security definer set search_path = '' as $$
begin
  if p_demo and (select auth.uid()) is not null then return null; end if;
  if not p_demo and not exists (
    select 1 from public.rayon_members where user_id = (select auth.uid()) and role = 'manager'
  ) then
    return null;
  end if;

  return (
    with purchases as materialized (
      select id, delivery_date as day from public.klarys_orders
      where not p_demo and delivery_date between p_from and least(p_to, rayon_demo.today())
    ), demo_days as (
      -- This seasonal report can also use an archived, fully generated demo December.
      select d.day from rayon_demo.workdays d
      join rayon_demo.months m on m.starts_on = date_trunc('month', d.day)::date and m.orders_ready
      where p_demo and d.day <= rayon_demo.today()
    ), demo as materialized (
      select d.day, l.product_id, l.supplier_quantity as quantity from demo_days d
      join rayon_demo.orders o on o.delivery_on = d.day
      join rayon_demo.order_lines l on l.order_id = o.id
      where d.day between p_from and p_to and l.confirmed_on <= rayon_demo.today() and l.supplier_quantity is not null
    ), catalog as (
      select variant, min(global_category) as category,
        case when count(distinct category) = 1 then min(category) end as product_group
      from public.waste_products where not p_demo and reviewed
      group by variant having count(distinct global_category) = 1
    ), lines as (
      select o.day, coalesce(nullif(l.manor_variant, ''), nullif(l.gtin, ''), nullif(l.internal_ref, ''), l.product_name) as reference,
        l.product_name, c.category, c.product_group, l.per_box, l.package_quantity_unit_id,
        l.validated_unit_id as unit, l.validated_quantity as quantity
      from purchases o join public.klarys_order_lines l on l.order_id = o.id
      left join catalog c on c.variant = l.manor_variant
      where l.counting_status = 'active' and l.validated_quantity is not null
        and l.validated_unit_id in (5, 6, 7)
      union all
      select d.day, p.manor_variant, p.order_name, p.category, p.product_group, p.per_box,
        p.package_quantity_unit_id, p.ordered_unit_id, d.quantity
      from demo d join rayon_demo.products p on p.id = d.product_id
    ), daily as (
      select day, reference, product_name, category, product_group, per_box, package_quantity_unit_id,
        unit, sum(quantity) as quantity
      from lines group by day, reference, product_name, category, product_group, per_box, package_quantity_unit_id, unit
    ), products as (
      select reference, product_name, category, product_group, per_box, package_quantity_unit_id,
        unit, jsonb_object_agg(day, quantity) as quantities
      from daily group by reference, product_name, category, product_group, per_box, package_quantity_unit_id, unit
    ), days as (
      select day from purchases
      union
      select greatest(i.covered_from, p_from) + n
      from public.klarys_imports i cross join lateral generate_series(0,
        least(i.covered_to, p_to, rayon_demo.today()) - greatest(i.covered_from, p_from)) n
      where not p_demo and i.covered_from <= p_to and i.covered_to >= p_from
      union
      select day from demo_days where day between p_from and p_to
    )
    select jsonb_build_object(
      'days', coalesce((select jsonb_agg(day order by day) from days), '[]'::jsonb),
      'products', coalesce((select jsonb_agg(to_jsonb(p) order by product_name, reference) from products p), '[]'::jsonb),
      'bounds', case when p_demo then
        (select jsonb_build_array(min(day), max(day)) from demo_days)
        else jsonb_build_array(
          least((select min(covered_from) from public.klarys_imports), (select min(delivery_date) from public.klarys_orders)),
          greatest((select max(covered_to) from public.klarys_imports), (select max(delivery_date) from public.klarys_orders))
        ) end
    )
  );
end;
$$;

revoke all on function public.get_holiday_orders(date, date, boolean) from public, anon, authenticated, service_role;
grant execute on function public.get_holiday_orders(date, date, boolean) to anon, authenticated;

-- The general demo report also opens the reference December when the simulation has that archive.
create or replace view rayon_demo.visible_orders as
select o.id as order_id, o.delivery_on as day, l.id, l.product_id, l.ordered_quantity,
  case when l.confirmed_on <= rayon_demo.today() then l.supplier_quantity end as validated_quantity,
  case when l.supplier_quantity is null then 'cancelled' else 'active' end as counting_status
from rayon_demo.orders o join rayon_demo.order_lines l on l.order_id = o.id
where o.delivery_on between (date_trunc('month', rayon_demo.today()::timestamp) - interval '5 months')::date
  and rayon_demo.today() + 14
  or o.delivery_on between (date_trunc('year', rayon_demo.today()::timestamp) - interval '1 month')::date
  and date_trunc('year', rayon_demo.today()::timestamp)::date - 1;

-- An explicitly selected Sunday can contain a holiday delivery in the ordinary order history too.
create or replace function public.get_orders_for_delivery(p_delivery_date date)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'latestDate', (select max(delivery_date) from public.klarys_orders),
    'lines', coalesce((
      select jsonb_agg(to_jsonb(item) order by item.id) from (
        select l.id, l.product_name, catalog.category, l.internal_ref, l.manor_article, l.manor_variant, l.gtin,
          l.origin_id, l.origin_label, l.ordered_quantity, l.ordered_unit_id, l.per_box, l.package_quantity_unit_id,
          l.validated_quantity, l.validated_unit_id, l.price_amount, l.price_unit_id, l.currency_id,
          l.counting_status, l.details->'is_bio' as is_bio
        from public.klarys_orders o join public.klarys_order_lines l on l.order_id = o.id
        left join lateral (
          select min(global_category) as category from public.waste_products where reviewed and variant = l.manor_variant
          having count(distinct global_category) = 1
        ) catalog on true
        where o.delivery_date = p_delivery_date
      ) item
    ), '[]'::jsonb)
  ) where exists (
    select 1 from public.rayon_members where user_id = (select auth.uid()) and role = 'manager'
  );
$$;
