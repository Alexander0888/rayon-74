\set ON_ERROR_STOP on
begin;

-- Exercise authenticated database roles against records that actually exist.
do $$
declare
  actor uuid := gen_random_uuid();
  member_role text;
  article bigint;
  template_id text := gen_random_uuid()::text;
  cells public.herb_id[] := array_fill(null::public.herb_id, array[48]);
begin
  insert into auth.users (id) values (actor);
  insert into public.waste_products (variant, source_name) values (actor::text, 'Test') returning id into article;
  perform set_config('request.jwt.claim.sub', actor::text, true);

  set local role authenticated;
  if public.get_cart_product_hud('avocado') is not null then
    raise exception 'Authentication alone must not grant product access';
  end if;
  reset role;

  foreach member_role in array array['employee', 'manager', 'super_manager'] loop
    insert into public.rayon_members (user_id, role) values (actor, member_role)
      on conflict (user_id) do update set role = excluded.role;
    set local role authenticated;
    if public.get_cart_product_hud('avocado') is null then
      raise exception 'Missing working HUD for %', member_role;
    end if;
    if member_role = 'employee' then
      if exists (select from public.waste_products where id = article)
        or public.get_orders_for_delivery(current_date) is not null
        or public.get_holiday_orders(current_date, current_date, false) is not null
        or public.get_waste_dashboard() is not null then
        raise exception 'Employee received report data';
      end if;
      update public.waste_products set category = 'Test' where id = article;
      if found then raise exception 'Employee changed a waste product'; end if;
    else
      update public.waste_products set category = 'Test' where id = article;
      if not found then raise exception 'Missing catalogue access for %', member_role; end if;
      insert into public.plan_templates (id, name, slots) values (template_id, 'Test', cells);
      perform public.apply_plan(template_id, 1, 'Test', cells);
      delete from public.plan_templates where id = template_id;
      if not found then raise exception 'Missing template access for %', member_role; end if;
    end if;
    reset role;
  end loop;
end;
$$;

rollback;
