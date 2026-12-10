create or replace function public.get_holiday_orders(p_from date, p_to date, p_demo boolean)
returns jsonb language plpgsql stable strict security definer set search_path = '' as $$
declare
  as_of date := rayon_demo.today();
begin
  if p_demo and (select auth.uid()) is not null then return null; end if;
  if not p_demo and not exists (
    select 1 from public.rayon_members where user_id = (select auth.uid()) and role = 'manager'
  ) then return null; end if;

  return (
    with purchases as materialized (
      select id, delivery_date as day from public.klarys_orders
      where not p_demo and delivery_date between p_from and p_to
    ), demo_days as materialized (
      select d.day from rayon_demo.workdays d
      join rayon_demo.months m on m.starts_on = date_trunc('month', d.day)::date and m.orders_ready
      where p_demo and d.day <= as_of + 14
    ), catalog as (
      select variant, min(global_category) as category,
        case when count(distinct category) = 1 then min(category) end as product_group
      from public.waste_products where not p_demo and reviewed
      group by variant having count(distinct global_category) = 1
    ), lines as (
      select o.day, coalesce(nullif(l.manor_variant, ''), nullif(l.gtin, ''), nullif(l.internal_ref, ''), l.product_name) as reference,
        l.product_name, c.category, c.product_group, coalesce(l.details->'is_bio' = 'true'::jsonb, false) as is_bio,
        l.per_box, l.package_quantity_unit_id,
        case when l.validated_quantity is null then l.ordered_unit_id else l.validated_unit_id end as unit,
        l.validated_quantity as confirmed,
        case when l.validated_quantity is null then l.ordered_quantity end as pending
      from purchases o join public.klarys_order_lines l on l.order_id = o.id
      left join catalog c on c.variant = l.manor_variant
      where l.counting_status = 'active' and (l.validated_quantity is not null or o.day >= as_of)
      union all
      select d.day, p.manor_variant, p.order_name, p.category, p.product_group, p.is_bio, p.per_box, p.package_quantity_unit_id,
        p.ordered_unit_id, case when l.confirmed_on <= as_of then l.supplier_quantity end,
        case when l.confirmed_on > as_of then l.ordered_quantity end
      from demo_days d join rayon_demo.orders o on o.delivery_on = d.day
      join rayon_demo.order_lines l on l.order_id = o.id join rayon_demo.products p on p.id = l.product_id
      where d.day between p_from and p_to and l.supplier_quantity is not null
        and (l.confirmed_on <= as_of or d.day >= as_of)
    ), daily as (
      select day, reference, product_name, category, product_group, is_bio, per_box, package_quantity_unit_id, unit,
        sum(confirmed) as confirmed, sum(pending) as pending
      from lines where unit in (5, 6, 7)
      group by day, reference, product_name, category, product_group, is_bio, per_box, package_quantity_unit_id, unit
    ), products as (
      select reference, product_name, category, product_group, is_bio, per_box, package_quantity_unit_id, unit,
        coalesce(jsonb_object_agg(day, confirmed) filter (where confirmed is not null), '{}') as quantities,
        coalesce(jsonb_object_agg(day, pending) filter (where pending is not null), '{}') as pending_quantities
      from daily group by reference, product_name, category, product_group, is_bio, per_box, package_quantity_unit_id, unit
    ), days as (
      select day from purchases
      union
      select greatest(i.covered_from, p_from) + n
      from public.klarys_imports i cross join lateral generate_series(0,
        least(i.covered_to, p_to) - greatest(i.covered_from, p_from)) n
      where not p_demo and i.covered_from <= p_to and i.covered_to >= p_from
      union
      select day from demo_days where day between p_from and p_to
    )
    select jsonb_build_object(
      'days', coalesce((select jsonb_agg(day order by day) from days), '[]'),
      'products', coalesce((select jsonb_agg(to_jsonb(p) order by product_name, reference) from products p), '[]'),
      'bounds', case when p_demo then (select jsonb_build_array(min(day), max(day)) from demo_days)
        else jsonb_build_array(
          least((select min(covered_from) from public.klarys_imports), (select min(delivery_date) from public.klarys_orders)),
          greatest((select max(covered_to) from public.klarys_imports), (select max(delivery_date) from public.klarys_orders))
        ) end,
      'last_planned', case when p_demo then (
        select max(d.day) from demo_days d join rayon_demo.orders o on o.delivery_on = d.day
        where d.day > as_of and exists (select 1 from rayon_demo.order_lines l where l.order_id = o.id
          and l.supplier_quantity is not null and (case when l.confirmed_on <= as_of then l.supplier_quantity else l.ordered_quantity end) > 0)
      ) else (
        select o.delivery_date from public.klarys_orders o where o.delivery_date > as_of
        and exists (select 1 from public.klarys_order_lines l where l.order_id = o.id
          and l.counting_status = 'active' and coalesce(l.validated_quantity, l.ordered_quantity) > 0
          and (case when l.validated_quantity is null then l.ordered_unit_id else l.validated_unit_id end) in (5, 6, 7))
        order by o.delivery_date desc limit 1
      ) end
    )
  );
end;
$$;
