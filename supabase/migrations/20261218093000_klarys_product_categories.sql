create table public.klarys_product_categories (
  manor_variant text primary key check (btrim(manor_variant) <> '' and manor_variant = btrim(manor_variant)),
  category text not null check (
    category in ('Légumes', 'Fruits', '4e gamme', 'Herbes', 'Olives', 'Fruits secs')
  )
);

alter table public.klarys_product_categories enable row level security;
revoke all on public.klarys_product_categories from public, anon, authenticated, service_role;

-- Capture the approved category at import time. A later catalog edit does not rewrite history.
create function public.set_klarys_product_category()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  select c.category into new.category_override
  from public.klarys_product_categories c
  where c.manor_variant = new.manor_variant;
  return new;
end;
$$;

revoke all on function public.set_klarys_product_category() from public, anon, authenticated, service_role;

create trigger set_klarys_product_category
  before insert on public.klarys_order_lines
  for each row
  when (new.category_override is null and new.manor_variant is not null)
  execute function public.set_klarys_product_category();
