-- Exact source pairs for the stable product keys used by the carrot stand.
create table rayon_demo.scene_product_pairs (
  alias text primary key,
  order_variant text not null unique,
  order_name text not null,
  pack numeric not null check (pack > 0),
  pack_unit integer not null check (pack_unit in (5, 6)),
  waste_variant text not null,
  waste_name text not null,
  unique (waste_variant, waste_name)
);
alter table rayon_demo.scene_product_pairs enable row level security;

insert into rayon_demo.scene_product_pairs values
  ('carrot-loose', '10001760724', 'Carotte - Vrac', 10, 5, '10001781090', 'Carotte CH Carotte CH'),
  ('carrot-bag', '10001761704', 'Carotte - Sac', 10, 6, '10001785984', 'Carotte 1kg CH Carotte 1k'),
  ('carrot-organic', '10001870468', 'Carotte - Sac', 8, 6, '10002301908', 'Natur BNP Carotte BNP Ca'),
  ('carrot-mixed', '10001960939', 'Carotte Mix Couleur', 10, 6, '10001785987', 'Carotte Mix 500 Carotte M'),
  ('carrot-bunch', '10001799309', 'Carotte Fane', 10, 6, '10001785985', 'Carotte bottes'),
  ('green-beans-bobby', '10001870661', 'Haricot Vert Extra Fin - Bobby', 6, 6, '10001861818', 'Haricot Boby Ex Haricot B');

create view rayon_demo.scene_product_sources as
select s.alias, s.order_variant, s.order_name,
  jsonb_build_array(s.order_variant, 7, s.pack, s.pack_unit) as order_key,
  w.id as waste_product_id
from rayon_demo.scene_product_pairs s
left join public.waste_products w on (w.variant, w.source_name) = (s.waste_variant, s.waste_name) and w.reviewed;

revoke all on rayon_demo.scene_product_pairs, rayon_demo.scene_product_sources from public, anon, authenticated, service_role;

create or replace function public.get_demo_product_hud(p_product text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with scene_source as materialized (
    select * from rayon_demo.scene_product_sources where alias = p_product
  ), sources as (
    -- Each side uses the product that the corresponding demo report already displays.
    select o.id as order_id, w.id as waste_id
    from scene_source s
    join rayon_demo.products o on o.order_key::jsonb = s.order_key
    join rayon_demo.products w on w.waste_product_id = s.waste_product_id
    union all
    select id, id from rayon_demo.products
    where id = rayon_demo.product_id(p_product) and not exists (select 1 from scene_source)
  ), product as materialized (
    select o.id, o.order_name, o.manor_variant, o.unit, o.ordered_unit_id, o.per_box, o.package_quantity_unit_id,
      w.id as waste_id, w.waste_name, w.unit as waste_unit
    from sources s
    join rayon_demo.products o on o.id = s.order_id
    join rayon_demo.products w on w.id = s.waste_id
  ), lines as materialized (
    select o.day, o.ordered_quantity, o.validated_quantity,
      p.ordered_unit_id, p.per_box, p.package_quantity_unit_id
    from product p join rayon_demo.visible_orders o on o.product_id = p.id where o.counting_status = 'active'
  ), recent as (
    select distinct day from lines where day < rayon_demo.today() and validated_quantity > 0
    order by day desc limit 3
  ), orders as (
    select l.day, a.kind, p.unit,
      sum(rayon_demo.base_quantity(a.quantity, l.ordered_unit_id, l.per_box, l.package_quantity_unit_id)) as quantity
    from lines l cross join product p cross join lateral (values
      ('ordered', l.ordered_quantity, l.day >= rayon_demo.today() - 29),
      ('confirmed', l.validated_quantity, l.day = rayon_demo.today() or l.day in (select day from recent))
    ) a(kind, quantity, visible)
    where a.visible and a.quantity > 0 group by 1,2,3
  ), waste as (
    select w.day, p.waste_unit as unit, w.quantity
    from product p join rayon_demo.visible_waste w on w.product_id = p.waste_id
    where w.day >= rayon_demo.today() - 29
  )
  select jsonb_build_object(
    'today', rayon_demo.today(), 'productId', p.id, 'name', p.order_name, 'wasteName', p.waste_name,
    'wasteUnit', p.waste_unit, 'manorVariant', p.manor_variant,
    'orders', coalesce((select jsonb_agg(to_jsonb(o) order by day, kind, unit) from orders o), '[]'::jsonb),
    'waste', coalesce((select jsonb_agg(to_jsonb(w) order by day) from waste w), '[]'::jsonb),
    'orderDays', coalesce((select jsonb_agg(day order by day) from rayon_demo.visible_workdays d
      join rayon_demo.months m on m.starts_on = date_trunc('month', d.day::timestamp)::date and m.orders_ready
      where day >= rayon_demo.today() - 29), '[]'::jsonb),
    'wasteDays', coalesce((select jsonb_agg(day order by day) from waste), '[]'::jsonb)
  ) from product p;
$$;

create or replace function public.get_cart_product_hud(p_product text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  current_day date := rayon_demo.today();
  period_start date := current_day - 29;
  product rayon_demo.products;
  scene_source rayon_demo.scene_product_sources;
  source_order_key text;
  source_waste_id bigint;
begin
  if not exists (
    select 1 from public.rayon_members where user_id = (select auth.uid()) and role = 'manager'
  ) then return null; end if;

  select * into scene_source from rayon_demo.scene_product_sources where alias = p_product;
  if found then
    source_waste_id := scene_source.waste_product_id;
  else
    select * into product from rayon_demo.products where id = rayon_demo.product_id(p_product);
    if found then
      source_order_key := product.order_key;
      source_waste_id := product.waste_product_id;
    elsif exists (select 1 from rayon_demo.scene_products where alias = p_product) then
      -- The working cards also function before the demo catalog has been prepared.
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

  return (
    with order_lines as materialized (
      select purchase.delivery_date as day, l.ordered_quantity, l.ordered_unit_id, l.validated_quantity,
        l.validated_unit_id, l.per_box, l.package_quantity_unit_id
      from public.klarys_order_lines l join public.klarys_orders purchase on purchase.id = l.order_id
      where purchase.department = 'RY74' and l.counting_status = 'active'
        and (
          l.manor_variant = scene_source.order_variant or (
            (l.manor_variant = source_order_key::jsonb->>0 or l.manor_variant is null)
            and rayon_demo.order_key(l) = source_order_key
          )
        )
        and extract(isodow from purchase.delivery_date) <= 6
    ), past as (
      select distinct day from order_lines where day < current_day and validated_quantity > 0
      order by day desc limit 3
    ), amounts as (
      select l.day, a.kind, rayon_demo.base_unit(a.unit_id, l.per_box, l.package_quantity_unit_id) as unit,
        sum(rayon_demo.base_quantity(a.quantity, a.unit_id, l.per_box, l.package_quantity_unit_id)) as quantity
      from order_lines l cross join lateral (values
        ('ordered', l.ordered_quantity, l.ordered_unit_id, l.day >= period_start),
        ('confirmed', l.validated_quantity, l.validated_unit_id, l.day = current_day or l.day in (select day from past))
      ) a(kind, quantity, unit_id, visible)
      where a.visible and a.quantity > 0 group by 1,2,3
    ), waste_catalog as (
      select id, unit from public.waste_products where id = source_waste_id and reviewed
    ), waste_totals as (
      select entry.recorded_on as day, catalog.unit, -entry.quantity as quantity
      from public.waste_daily entry join waste_catalog catalog on catalog.id = entry.product_id
      where entry.recorded_on between period_start and current_day and extract(isodow from entry.recorded_on) <= 6
    ), order_days as (
      select distinct delivery_date as day from public.klarys_orders
      where department = 'RY74' and delivery_date between period_start and current_day
        and extract(isodow from delivery_date) <= 6
    ), waste_days as (
      select period_start + n as day from generate_series(0, 29) n
      where extract(isodow from period_start + n) <= 6 and exists (select 1 from waste_catalog)
        and exists (select 1 from public.waste_imports where period_start + n between covered_from and covered_to)
    )
    select jsonb_build_object(
      'today', current_day, 'name', coalesce(scene_source.order_name, product.order_name),
      'orders', coalesce((select jsonb_agg(to_jsonb(t) order by day, kind, unit) from amounts t), '[]'::jsonb),
      'waste', coalesce((select jsonb_agg(to_jsonb(t) order by day, unit) from waste_totals t), '[]'::jsonb),
      'orderDays', coalesce((select jsonb_agg(day order by day) from order_days), '[]'::jsonb),
      'wasteDays', coalesce((select jsonb_agg(day order by day) from waste_days), '[]'::jsonb),
      'wasteUnit', (select unit from waste_catalog)
    )
  );
end;
$$;
