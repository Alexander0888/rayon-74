create table rayon_demo.salad_hud_products (
  alias text primary key,
  name text not null
);

create table rayon_demo.salad_hud_order_variants (
  alias text not null references rayon_demo.salad_hud_products,
  order_variant text not null,
  pack numeric not null check (pack > 0),
  pack_unit integer not null check (pack_unit in (5, 6)),
  primary key (alias, order_variant)
);

create table rayon_demo.salad_hud_waste_pairs (
  alias text not null references rayon_demo.salad_hud_products,
  waste_variant text not null,
  waste_name text not null,
  primary key (alias, waste_variant, waste_name)
);

alter table rayon_demo.salad_hud_products enable row level security;
alter table rayon_demo.salad_hud_order_variants enable row level security;
alter table rayon_demo.salad_hud_waste_pairs enable row level security;

insert into rayon_demo.salad_hud_products values
  ('salad-trio-living', 'Salade Trio Living'),
  ('salad-butter', 'Salade pommée verte'),
  ('salad-batavia', 'Batavia'),
  ('salad-romaine', 'Laitue romaine'),
  ('salad-radicchio', 'Chicorée rouge'),
  ('salad-swiss-cucumber', 'Concombre Nostrano'),
  ('salad-bio-cucumber', 'Concombre Bio'),
  ('salad-mini-endive', 'Endives mini · 300 g'),
  ('salad-radish', 'Radis en botte'),
  ('salad-oakleaf', 'Feuille de chêne rouge'),
  ('salad-lamb', 'Rampon · 200 g'),
  ('salad-little-gem', 'Laitue mini mix · 3 pièces'),
  ('salad-iceberg', 'Salade Iceberg'),
  ('salad-mini-cucumber', 'Concombre mini'),
  ('salad-cucumber', 'Concombre'),
  ('salad-endive', 'Endives · 500 g'),
  ('salad-spring-onion', 'Oignon tige en botte');

insert into rayon_demo.salad_hud_order_variants values
  ('salad-trio-living', '10001954890', 8, 6),
  ('salad-butter', '10001762230', 8, 6),
  ('salad-butter', '10001800920', 8, 6),
  ('salad-batavia', '10001798206', 8, 6),
  ('salad-romaine', '10004218377', 8, 6),
  ('salad-romaine', '10001799922', 5, 5),
  ('salad-radicchio', '10001760573', 5, 5),
  ('salad-swiss-cucumber', '10001764710', 5, 5),
  ('salad-swiss-cucumber', '10001867893', 5, 5),
  ('salad-bio-cucumber', '10001778959', 12, 6),
  ('salad-mini-endive', '10001760077', 8, 6),
  ('salad-mini-endive', '10001760078', 8, 6),
  ('salad-radish', '10001760597', 12, 6),
  ('salad-oakleaf', '10003941926', 8, 6),
  ('salad-lamb', '10001760553', 6, 6),
  ('salad-little-gem', '10001960942', 10, 6),
  ('salad-iceberg', '10001870685', 10, 6),
  ('salad-mini-cucumber', '10001798229', 5, 5),
  ('salad-cucumber', '10001764709', 12, 6),
  ('salad-cucumber', '10001756620', 12, 6),
  ('salad-endive', '10001760073', 10, 6),
  ('salad-endive', '10001870594', 10, 6),
  ('salad-spring-onion', '10001760731', 12, 6);

insert into rayon_demo.salad_hud_waste_pairs values
  ('salad-trio-living', '10001954892', 'Salade Trio Living CH'),
  ('salad-butter', '10001786679', 'Salade Pommée C Salade Po'),
  ('salad-batavia', '10001785981', 'Batavia CH Batavia CH'),
  ('salad-romaine', '10003632184', 'Laitue Romaine CH'),
  ('salad-radicchio', '10001781103', 'Chicorée rouge Chicorée'),
  ('salad-swiss-cucumber', '10001786313', 'Concombre Nostr Concombre'),
  ('salad-swiss-cucumber', '10001781119', 'Concombre Nostr Concombre'),
  ('salad-bio-cucumber', '10002295012', 'Natur BNP Concombr BNP Co'),
  ('salad-mini-endive', '10001786608', 'Endive mini 300g'),
  ('salad-radish', '10001786659', 'Radis Botte'),
  ('salad-oakleaf', '10001786612', 'Feuille de Chên Feuille d'),
  ('salad-oakleaf', '10001786613', 'Feuille de Chên Feuille d'),
  ('salad-lamb', '10001786663', 'Rampon 200g CH Rampon 200'),
  ('salad-little-gem', '10001969929', 'Laitue mini trio CH'),
  ('salad-iceberg', '10001786623', 'Iceberg CH Iceberg CH'),
  ('salad-mini-cucumber', '10001781118', 'Concombre mini Concombre'),
  ('salad-cucumber', '10001786601', 'Concombre CH Concombre CH'),
  ('salad-endive', '10001786606', 'Endive 500g CH Endive 500'),
  ('salad-endive', '10001786931', 'Endive 500g IMP Endive 50'),
  ('salad-spring-onion', '10001786638', 'Oignon Tige CH Oignon Tig');

create view rayon_demo.salad_hud_reviewed_waste as
select s.alias, w.id, w.unit
from rayon_demo.salad_hud_waste_pairs s
join public.waste_products w on (w.variant, w.source_name) = (s.waste_variant, s.waste_name) and w.reviewed;

revoke all on rayon_demo.salad_hud_products, rayon_demo.salad_hud_order_variants,
  rayon_demo.salad_hud_waste_pairs, rayon_demo.salad_hud_reviewed_waste from public, anon, authenticated, service_role;

create or replace function public.get_demo_product_hud(p_product text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with salad as (
    select * from rayon_demo.salad_hud_products where alias = p_product
  ), scene_source as materialized (
    select * from rayon_demo.scene_product_sources where alias = p_product and not exists (select 1 from salad)
  ), legacy_sources as materialized (
    select o.id as order_id, w.id as waste_id
    from scene_source s
    join rayon_demo.products o on o.order_key::jsonb = s.order_key
    join rayon_demo.products w on w.waste_product_id = s.waste_product_id
    union all
    select id, id from rayon_demo.products where id = rayon_demo.product_id(p_product)
      and not exists (select 1 from scene_source) and not exists (select 1 from salad)
  ), metadata as (
    select jsonb_build_object('productId', alias, 'name', name) as data from salad
    union all
    select jsonb_build_object('productId', o.id, 'name', o.order_name, 'wasteName', w.waste_name, 'manorVariant', o.manor_variant)
    from legacy_sources s
    join rayon_demo.products o on o.id = s.order_id
    join rayon_demo.products w on w.id = s.waste_id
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
    select l.day, a.kind, p.unit,
      sum(rayon_demo.base_quantity(a.quantity, p.ordered_unit_id, p.per_box, p.package_quantity_unit_id)) as quantity
    from order_products s join rayon_demo.products p on p.id = s.id
    join rayon_demo.visible_orders l on l.product_id = s.id
    cross join lateral (values
      ('ordered', l.ordered_quantity),
      ('confirmed', case when l.day <= rayon_demo.today() then l.validated_quantity end),
      ('pending', case when l.day <= rayon_demo.today() and l.validated_quantity is null
        and exists (select 1 from salad) then l.ordered_quantity end)
    ) a(kind, quantity)
    where l.counting_status = 'active' and l.day >= rayon_demo.today() - 29 and a.quantity > 0
    group by 1,2,3
  ), waste as (
    select w.day, p.unit, sum(w.quantity) as quantity
    from waste_catalog p join rayon_demo.visible_waste w on w.product_id = p.id
    where w.day >= rayon_demo.today() - 29 group by 1,2
  )
  select metadata.data || jsonb_build_object(
    'today', rayon_demo.today(),
    'wasteUnit', (select min(unit) from waste_catalog having count(distinct unit) = 1),
    'orders', coalesce((select jsonb_agg(to_jsonb(o) order by day, kind, unit) from orders o), '[]'::jsonb),
    'waste', coalesce((select jsonb_agg(to_jsonb(w) order by day, unit) from waste w), '[]'::jsonb),
    'orderDays', coalesce((select jsonb_agg(day order by day) from rayon_demo.visible_workdays d
      join rayon_demo.months m on m.starts_on = date_trunc('month', d.day::timestamp)::date and m.orders_ready
      where day >= rayon_demo.today() - 29), '[]'::jsonb),
    'wasteDays', coalesce((select jsonb_agg(distinct day order by day) from waste), '[]'::jsonb)
  ) from metadata;
$$;

create or replace function public.get_cart_product_hud(p_product text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  current_day date := rayon_demo.today();
  period_start date := current_day - 29;
  salad rayon_demo.salad_hud_products;
  product rayon_demo.products;
  scene_source rayon_demo.scene_product_sources;
  source_order_key text;
  source_waste_id bigint;
begin
  if not exists (
    select 1 from public.rayon_members where user_id = (select auth.uid()) and role = 'manager'
  ) then return null; end if;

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
        -- Keep the cart available before the demo catalog has been prepared.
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
      where purchase.department = 'RY74' and l.counting_status = 'active'
        and purchase.delivery_date >= period_start and extract(isodow from purchase.delivery_date) <= 6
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
        ('pending', case when l.day <= current_day and l.validated_quantity is null
          and salad.alias is not null then l.ordered_quantity end, l.ordered_unit_id)
      ) a(kind, quantity, unit_id)
      where a.quantity >= 0 group by 1,2,3
    ), waste_catalog as (
      select id, unit from public.waste_products where id = source_waste_id and reviewed
      union
      select id, unit from rayon_demo.salad_hud_reviewed_waste where alias = p_product
    ), waste_totals as (
      select entry.recorded_on as day, catalog.unit, -sum(entry.quantity) as quantity
      from public.waste_daily entry join waste_catalog catalog on catalog.id = entry.product_id
      where entry.recorded_on between period_start and current_day and extract(isodow from entry.recorded_on) <= 6
      group by 1,2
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
      'today', current_day, 'name', coalesce(salad.name, scene_source.order_name, product.order_name),
      'orders', coalesce((select jsonb_agg(to_jsonb(t) order by day, kind, unit) from amounts t), '[]'::jsonb),
      'waste', coalesce((select jsonb_agg(to_jsonb(t) order by day, unit) from waste_totals t), '[]'::jsonb),
      'orderDays', coalesce((select jsonb_agg(day order by day) from order_days), '[]'::jsonb),
      'wasteDays', coalesce((select jsonb_agg(day order by day) from waste_days), '[]'::jsonb),
      'wasteUnit', (select min(unit) from waste_catalog having count(distinct unit) = 1)
    )
  );
end;
$$;
