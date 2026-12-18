-- Keep the role change and every permission check atomic, including in SQL Editor.
-- Promotions are separate, explicit operations on selected production user IDs.
do $roles$
declare
  target regprocedure;
  definition text;
  old_guard text;
  new_guard text;
begin
  -- Stop for review if a legacy tour editor exists. Never grant that account
  -- access to real reports or product data implicitly.
  alter table public.rayon_members drop constraint rayon_members_role_check,
    add constraint rayon_members_role_check check (role in ('super_manager', 'manager', 'employee'));

  alter policy "Managers manage templates" on public.plan_templates
    using (exists (select 1 from public.rayon_members
      where user_id = (select auth.uid()) and role in ('manager', 'super_manager')))
    with check (exists (select 1 from public.rayon_members
      where user_id = (select auth.uid()) and role in ('manager', 'super_manager')));
  alter policy "Managers read waste imports" on public.waste_imports
    using (exists (select 1 from public.rayon_members
      where user_id = (select auth.uid()) and role in ('manager', 'super_manager')));
  alter policy "Managers read waste products" on public.waste_products
    using (exists (select 1 from public.rayon_members
      where user_id = (select auth.uid()) and role in ('manager', 'super_manager')));
  alter policy "Managers review waste products" on public.waste_products
    using (exists (select 1 from public.rayon_members
      where user_id = (select auth.uid()) and role in ('manager', 'super_manager')));
  alter policy "Managers read waste totals" on public.waste_daily
    using (exists (select 1 from public.rayon_members
      where user_id = (select auth.uid()) and role in ('manager', 'super_manager')));

  -- Installations have different delivery calendars. Preserve the deployed
  -- report bodies, function owners, parameters and grants. Replace exactly
  -- one role predicate per known function or abort the entire migration.
  for target, old_guard, new_guard in
    select f::regprocedure, $old$role = 'manager'$old$, $new$role in ('manager', 'super_manager')$new$
    from unnest(array[
      'public.apply_plan(text,bigint,text,public.herb_id[])',
      'public.apply_waste_import(jsonb,jsonb,boolean)',
      'public.get_orders_for_delivery(date)',
      'public.get_holiday_orders(date,date,boolean)',
      'public.get_waste_dashboard()'
    ]) f
    union all
    select 'public.publish_visit_layout(bigint,jsonb)'::regprocedure,
      $old$role in ('manager', 'admin')$old$, $new$role = 'super_manager'$new$
    union all
    -- Managers may look up a catalogue ID. Employees may only request
    -- individual products mapped to the tour, never arbitrary catalogue IDs.
    select 'public.get_cart_product_hud(text,date)'::regprocedure,
      $old$role = 'manager'$old$,
      $new$(role in ('manager', 'super_manager') or (role = 'employee' and (
        exists (select 1 from rayon_demo.scene_products where alias = p_product)
        or exists (select 1 from rayon_demo.scene_product_pairs where alias = p_product)
        or exists (select 1 from rayon_demo.salad_hud_products where alias = p_product)
      )))$new$
  loop
    definition := pg_catalog.pg_get_functiondef(target);
    if position('public.rayon_members' in definition) = 0
       or cardinality(string_to_array(definition, old_guard)) <> 2 then
      raise exception 'Unexpected access check in %', target;
    end if;
    execute replace(definition, old_guard, new_guard);
  end loop;
end;
$roles$;
