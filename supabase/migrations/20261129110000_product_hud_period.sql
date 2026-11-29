create table public.klarys_imports (
  department text not null check (department = 'RY74'),
  delivery_location_id integer not null check (delivery_location_id = 7636),
  covered_from date not null,
  covered_to date not null check (covered_to >= covered_from),
  source_captured_at timestamptz not null,
  primary key (department, delivery_location_id, covered_from, covered_to)
);

alter table public.klarys_imports enable row level security;
revoke all on public.klarys_imports from public, anon, authenticated, service_role;

-- The demo generator still follows its trading calendar. Allow actual Sunday and zero rows in a HUD snapshot.
alter table rayon_demo.workdays drop constraint workdays_day_check;
alter table rayon_demo.order_lines drop constraint order_lines_check,
  add constraint order_lines_supplier_quantity_check check (supplier_quantity >= 0 and supplier_quantity <= ordered_quantity);

drop function public.get_demo_product_hud(text);
drop function public.get_cart_product_hud(text);

create function public.get_demo_product_hud(p_product text, p_end_date date default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with coverage as (
    select rayon_demo.today() as today, min(starts_on) as history_start,
      max(ends_on) as waste_through, max(ends_on) filter (where orders_ready) as orders_through
    from (
      select starts_on, orders_ready, least((starts_on + interval '1 month')::date - 1, rayon_demo.today()) as ends_on
      from rayon_demo.months where starts_on <= rayon_demo.today()
    ) months
  ), dates as (
    select *, coalesce(p_end_date, least(waste_through, orders_through), today) as period_end from coverage
  ), calendar as (
    select dates.period_end - n as day, m.orders_ready
    from dates cross join generate_series(0, 29) n
    join rayon_demo.months m on m.starts_on = date_trunc('month', (dates.period_end - n)::timestamp)::date
    where dates.period_end - n <= dates.today
  ), salad as (
    select * from rayon_demo.salad_hud_products where alias = p_product
  ), scene_source as materialized (
    select * from rayon_demo.scene_product_sources where alias = p_product and not exists (select 1 from salad)
  ), legacy_sources as materialized (
    select o.id as order_id, w.id as waste_id
    from scene_source s
    left join rayon_demo.products o on o.order_key::jsonb = s.order_key
    left join rayon_demo.products w on w.waste_product_id = s.waste_product_id
    union all
    select id, id from rayon_demo.products where id = rayon_demo.product_id(p_product)
      and not exists (select 1 from scene_source) and not exists (select 1 from salad)
  ), metadata as (
    select jsonb_build_object('productId', alias, 'name', name) as data from salad
    union all
    select jsonb_build_object('productId', coalesce(to_jsonb(o.id), to_jsonb(p_product)),
      'name', coalesce(o.order_name, (select order_name from scene_source)),
      'wasteName', w.waste_name, 'manorVariant', o.manor_variant)
    from legacy_sources s
    left join rayon_demo.products o on o.id = s.order_id
    left join rayon_demo.products w on w.id = s.waste_id
    union all
    select jsonb_build_object('productId', alias, 'name', order_name) from rayon_demo.scene_products
    where alias = p_product and not exists (select 1 from legacy_sources) and not exists (select 1 from salad)
  ), order_products as (
    select order_id as id from legacy_sources
    union
    select p.id from rayon_demo.salad_hud_order_variants s
    join rayon_demo.products p on p.order_key::jsonb = jsonb_build_array(s.order_variant, 7, s.pack, s.pack_unit)
    where s.alias = p_product
  ), waste_products as (
    select waste_id as id from legacy_sources
    union
    select p.id from rayon_demo.salad_hud_reviewed_waste s
    join rayon_demo.products p on p.waste_product_id = s.id
    where s.alias = p_product
  ), waste_catalog as (
    select p.id, p.unit from waste_products s join rayon_demo.products p on p.id = s.id
  ), orders as (
    select purchase.delivery_on as day, a.kind, p.unit,
      sum(rayon_demo.base_quantity(a.quantity, p.ordered_unit_id, p.per_box, p.package_quantity_unit_id)) as quantity
    from order_products s join rayon_demo.products p on p.id = s.id
    join rayon_demo.order_lines l on l.product_id = p.id
    join rayon_demo.orders purchase on purchase.id = l.order_id
    cross join dates
    cross join lateral (values
      ('ordered', l.ordered_quantity),
      ('confirmed', case when purchase.delivery_on <= today and l.confirmed_on <= today then l.supplier_quantity end),
      ('pending', case when purchase.delivery_on <= today and l.confirmed_on > today then l.ordered_quantity end)
    ) a(kind, quantity)
    where l.supplier_quantity is not null and a.quantity >= 0
      and purchase.delivery_on between period_end - 29 and least(today + 14,
        case when period_end = today then today + 14 else period_end end)
    group by 1,2,3
  ), waste as (
    select w.day, p.unit, sum(w.quantity) as quantity
    from waste_catalog p join rayon_demo.waste w on w.product_id = p.id cross join dates
    where w.day between period_end - 29 and least(period_end, today) group by 1,2
  )
  select metadata.data || jsonb_build_object(
    'today', today, 'periodEnd', period_end, 'historyStart', history_start,
    'wasteThrough', waste_through, 'ordersThrough', orders_through,
    'wasteUnit', (select min(unit) from waste_catalog having count(distinct unit) = 1),
    'orders', coalesce((select jsonb_agg(to_jsonb(o) order by day, kind, unit) from orders o), '[]'::jsonb),
    'waste', coalesce((select jsonb_agg(to_jsonb(w) order by day, unit) from waste w), '[]'::jsonb),
    'orderDays', coalesce((select jsonb_agg(day order by day) from calendar where orders_ready), '[]'::jsonb),
    'wasteDays', coalesce((select jsonb_agg(day order by day) from calendar where exists (select 1 from waste_catalog)), '[]'::jsonb)
  ) from metadata cross join dates;
$$;

create function public.get_cart_product_hud(p_product text, p_end_date date default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  current_day date := rayon_demo.today();
  waste_through date;
  orders_through date;
  period_end date;
  period_start date;
  salad rayon_demo.salad_hud_products;
  product rayon_demo.products;
  scene_source rayon_demo.scene_product_sources;
  source_order_key text;
  source_waste_id bigint;
begin
  if not exists (
    select 1 from public.rayon_members where user_id = (select auth.uid()) and role = 'manager'
  ) then return null; end if;

  select max(covered_to) into waste_through from public.waste_imports;
  -- Older imports recorded orders without coverage. Only their observed delivery days can be recovered from the database.
  select greatest(
    (select max(least(covered_to, current_day)) from public.klarys_imports
      where department = 'RY74' and delivery_location_id = 7636 and covered_from <= current_day),
    (select max(delivery_date) from public.klarys_orders
      where department = 'RY74' and delivery_location_id = 7636 and delivery_date <= current_day)
  ) into orders_through;
  period_end := coalesce(p_end_date, least(waste_through, orders_through), current_day);
  period_start := period_end - 29;

  select * into salad from rayon_demo.salad_hud_products where alias = p_product;
  if not found then
    select * into scene_source from rayon_demo.scene_product_sources where alias = p_product;
    if found then
      source_waste_id := scene_source.waste_product_id;
    else
      select * into product from rayon_demo.products where id = rayon_demo.product_id(p_product);
      if found then
        source_order_key := product.order_key;
        source_waste_id := product.waste_product_id;
      elsif exists (select 1 from rayon_demo.scene_products where alias = p_product) then
        select min(rayon_demo.order_key(l)) into source_order_key
        from rayon_demo.scene_products s join public.klarys_order_lines l
          on s.order_name = l.product_name and s.pack = l.per_box and l.package_quantity_unit_id = 6
        where s.alias = p_product having count(distinct rayon_demo.order_key(l)) = 1;
        select min(w.id) into source_waste_id
        from rayon_demo.scene_products s join public.waste_products w on s.waste_name = w.source_name
        where s.alias = p_product and w.reviewed having count(*) = 1;
      else
        raise exception 'Produit indisponible' using errcode = '22023';
      end if;
    end if;
  end if;

  return (
    with order_lines as (
      select purchase.delivery_date as day, l.ordered_quantity, l.ordered_unit_id, l.validated_quantity,
        l.validated_unit_id, l.per_box, l.package_quantity_unit_id
      from public.klarys_order_lines l join public.klarys_orders purchase on purchase.id = l.order_id
      where purchase.department = 'RY74' and purchase.delivery_location_id = 7636 and l.counting_status = 'active'
        and purchase.delivery_date >= period_start and (purchase.delivery_date <= period_end or period_end = current_day)
        and (
          exists (select 1 from rayon_demo.salad_hud_order_variants s where s.alias = p_product and s.order_variant = l.manor_variant)
          or l.manor_variant = scene_source.order_variant
          or ((l.manor_variant = source_order_key::jsonb->>0 or l.manor_variant is null) and rayon_demo.order_key(l) = source_order_key)
        )
    ), amounts as (
      select l.day, a.kind, rayon_demo.base_unit(a.unit_id, l.per_box, l.package_quantity_unit_id) as unit,
        sum(rayon_demo.base_quantity(a.quantity, a.unit_id, l.per_box, l.package_quantity_unit_id)) as quantity
      from order_lines l cross join lateral (values
        ('ordered', l.ordered_quantity, l.ordered_unit_id),
        ('confirmed', case when l.day <= current_day then l.validated_quantity end, l.validated_unit_id),
        ('pending', case when l.day <= current_day and l.validated_quantity is null then l.ordered_quantity end, l.ordered_unit_id)
      ) a(kind, quantity, unit_id)
      where a.quantity >= 0 group by 1,2,3
    ), waste_catalog as (
      select id, unit from public.waste_products where id = source_waste_id and reviewed
      union
      select id, unit from rayon_demo.salad_hud_reviewed_waste where alias = p_product
    ), waste_totals as (
      select entry.recorded_on as day, catalog.unit, -sum(entry.quantity) as quantity
      from public.waste_daily entry join waste_catalog catalog on catalog.id = entry.product_id
      where entry.recorded_on between period_start and period_end
      group by 1,2
    ), calendar as (
      select period_start + n as day from generate_series(0, 29) n
    ), order_days as (
      select day from calendar where day <= current_day and (
        exists (select 1 from public.klarys_imports where department = 'RY74' and delivery_location_id = 7636
          and day between covered_from and covered_to)
        or exists (select 1 from public.klarys_orders where department = 'RY74' and delivery_location_id = 7636 and delivery_date = day)
      )
    ), waste_days as (
      select day from calendar where exists (select 1 from waste_catalog)
        and exists (select 1 from public.waste_imports where day between covered_from and covered_to)
    )
    select jsonb_build_object(
      'today', current_day, 'periodEnd', period_end, 'wasteThrough', waste_through, 'ordersThrough', orders_through,
      'name', coalesce(salad.name, scene_source.order_name, product.order_name),
      'orders', coalesce((select jsonb_agg(to_jsonb(t) order by day, kind, unit) from amounts t), '[]'::jsonb),
      'waste', coalesce((select jsonb_agg(to_jsonb(t) order by day, unit) from waste_totals t), '[]'::jsonb),
      'orderDays', coalesce((select jsonb_agg(day order by day) from order_days), '[]'::jsonb),
      'wasteDays', coalesce((select jsonb_agg(day order by day) from waste_days), '[]'::jsonb),
      'wasteUnit', (select min(unit) from waste_catalog having count(distinct unit) = 1)
    )
  );
end;
$$;

revoke all on function public.get_demo_product_hud(text, date), public.get_cart_product_hud(text, date)
  from public, anon, authenticated, service_role;
grant execute on function public.get_demo_product_hud(text, date) to anon;
grant execute on function public.get_cart_product_hud(text, date) to authenticated;
