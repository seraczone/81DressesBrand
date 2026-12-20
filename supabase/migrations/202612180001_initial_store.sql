create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.is_store_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$ select exists (select 1 from public.profiles where id = auth.uid() and is_admin); $$;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique,
  description text not null default '', active boolean not null default true,
  "createdAt" timestamptz not null default now()
);
create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique,
  description text not null default '', active boolean not null default true,
  "createdAt" timestamptz not null default now()
);
create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique,
  description text not null default '', active boolean not null default true,
  "createdAt" timestamptz not null default now()
);
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique,
  description text not null default '', price numeric(12,2), "imageUrl" text not null default '', "imagePath" text,
  "categoryId" uuid references public.categories(id) on delete set null,
  "collectionId" uuid references public.collections(id) on delete set null,
  "brandId" uuid references public.brands(id) on delete set null,
  "purchaseMode" text not null default 'purchase', published boolean not null default false,
  active boolean not null default true, featured boolean not null default false,
  "isNewArrival" boolean not null default false, "bestSeller" boolean not null default false,
  sizes text[] not null default '{}', colours text[] not null default '{}', stock integer not null default 0,
  status text not null default 'draft', "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  constraint products_price_nonnegative check (price is null or price >= 0),
  constraint products_stock_nonnegative check (stock >= 0)
);
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(), name text not null, email text not null default '',
  phone text not null default '', message text not null, type text not null default 'General enquiry',
  status text not null default 'new', "createdAt" timestamptz not null default now()
);
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(), name text not null, email text not null default '',
  phone text not null, type text not null, "preferredDate" text not null, "eventDate" text not null default '',
  "preferredTime" text not null default '', message text not null default '',
  status text not null default 'pending_review', confirmed boolean not null default false,
  "createdAt" timestamptz not null default now()
);
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(), name text not null, email text not null default '',
  phone text not null, note text not null default '', items jsonb not null,
  subtotal numeric(12,2) not null default 0, currency text not null default 'NGN',
  status text not null default 'received', "paymentStatus" text not null default 'not_enabled',
  "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null default now()
);

create or replace function public.validate_store_order()
returns trigger language plpgsql security definer set search_path = public
as $$
declare item jsonb; product_row public.products%rowtype; computed_total numeric(12,2) := 0; qty integer; normalized_items jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(new.items) <> 'array' or jsonb_array_length(new.items) = 0 or jsonb_array_length(new.items) > 30 then
    raise exception 'The order must contain between 1 and 30 items.';
  end if;
  for item in select value from jsonb_array_elements(new.items) loop
    qty := greatest(1, least(20, coalesce((item->>'quantity')::integer, 1)));
    select * into product_row from public.products where id = (item->>'productId')::uuid and published and status <> 'archived';
    if not found or product_row.price is null or product_row."purchaseMode" = 'enquiry' then
      raise exception 'A selected piece is not available for direct order.';
    end if;
    computed_total := computed_total + product_row.price * qty;
    normalized_items := normalized_items || jsonb_build_array(jsonb_build_object(
      'productId', product_row.id, 'name', product_row.name, 'quantity', qty,
      'unitPrice', product_row.price, 'size', coalesce(item->>'size', ''),
      'colour', coalesce(item->>'colour', '')
    ));
  end loop;
  new.items := normalized_items;
  new.subtotal := computed_total;
  new."paymentStatus" := 'not_enabled';
  return new;
end; $$;
drop trigger if exists orders_validate_before_save on public.orders;
create trigger orders_validate_before_save before insert on public.orders
for each row execute function public.validate_store_order();

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.collections enable row level security;
alter table public.brands enable row level security;
alter table public.products enable row level security;
alter table public.enquiries enable row level security;
alter table public.appointments enable row level security;
alter table public.orders enable row level security;

create policy "Admins read profiles" on public.profiles for select to authenticated using (public.is_store_admin());
create policy "Admins manage profiles" on public.profiles for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());
create policy "Public reads active categories" on public.categories for select to anon, authenticated using (active or public.is_store_admin());
create policy "Admins manage categories" on public.categories for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());
create policy "Public reads active collections" on public.collections for select to anon, authenticated using (active or public.is_store_admin());
create policy "Admins manage collections" on public.collections for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());
create policy "Public reads active brands" on public.brands for select to anon, authenticated using (active or public.is_store_admin());
create policy "Admins manage brands" on public.brands for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());
create policy "Public reads published products" on public.products for select to anon, authenticated using ((published and status <> 'archived') or public.is_store_admin());
create policy "Admins manage products" on public.products for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());
create policy "Public submits enquiries" on public.enquiries for insert to anon, authenticated with check (length(trim(name)) > 0 and length(trim(message)) > 0);
create policy "Admins manage enquiries" on public.enquiries for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());
create policy "Public submits appointments" on public.appointments for insert to anon, authenticated with check (length(trim(name)) > 0 and length(trim(phone)) > 0);
create policy "Admins manage appointments" on public.appointments for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());
create policy "Public submits orders" on public.orders for insert to anon, authenticated with check (length(trim(name)) > 0 and length(trim(phone)) > 0);
create policy "Admins manage orders" on public.orders for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalog', 'catalog', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 3145728, allowed_mime_types = excluded.allowed_mime_types;
create policy "Public reads catalogue images" on storage.objects for select to anon, authenticated using (bucket_id = 'catalog');
create policy "Admins upload catalogue images" on storage.objects for insert to authenticated with check (bucket_id = 'catalog' and public.is_store_admin());
create policy "Admins update catalogue images" on storage.objects for update to authenticated using (bucket_id = 'catalog' and public.is_store_admin()) with check (bucket_id = 'catalog' and public.is_store_admin());
create policy "Admins remove catalogue images" on storage.objects for delete to authenticated using (bucket_id = 'catalog' and public.is_store_admin());

insert into public.categories (name, slug, description) values
  ('Bridal', 'bridal', 'Bridal pieces and wedding looks.'),
  ('Dresses', 'dresses', 'The 81DRESSES edit.'),
  ('Eveningwear', 'eveningwear', 'Evening and formal dressing.'),
  ('Occasionwear', 'occasionwear', 'Pieces for celebrations and special occasions.'),
  ('Ready-to-wear', 'ready-to-wear', 'Available-to-purchase pieces.'),
  ('Bespoke & Custom', 'bespoke-custom', 'Consultation-led custom designs.')
on conflict (slug) do nothing;
insert into public.collections (name, slug, description) values
  ('New Arrivals', 'new-arrivals', 'Recently added pieces.'),
  ('Signature Collection', 'signature-collection', 'The 81DRESSES signature edit.'),
  ('Seasonal Edit', 'seasonal-edit', 'A considered seasonal selection.')
on conflict (slug) do nothing;
insert into public.brands (name, slug, description) values
  ('81DRESSES', '81dresses', 'The house label.')
on conflict (slug) do nothing;
