-- Pixel Cloud's approved catalog. Prices are in KWD, with three decimal places.
-- Keep the existing product slugs and app-relative image paths.
create table public.products (
  id text primary key,
  name text not null,
  category text not null,
  price numeric(12, 3) not null check (price >= 0),
  description text not null,
  image_url text not null,
  created_at timestamptz not null default now()
);

-- Text subjects support both Supabase Auth UUIDs and Clerk user IDs.
-- Ownership comes from a verified JWT, never client-supplied authorization.
create table public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default (auth.jwt() ->> 'sub')
    check (length(btrim(user_id)) > 0),
  product_id text not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint favorites_user_product_unique unique (user_id, product_id)
);

create index favorites_product_id_idx on public.favorites(product_id);

alter table public.products enable row level security;
alter table public.favorites enable row level security;

revoke all privileges on table public.products from public, anon, authenticated;
revoke all privileges on table public.favorites from public, anon, authenticated;
grant select on table public.products to anon, authenticated;
grant select, insert, delete on table public.favorites to authenticated;

create policy products_public_read
  on public.products for select
  to anon, authenticated
  using (true);

create policy favorites_read_own
  on public.favorites for select
  to authenticated
  using (user_id = (select auth.jwt() ->> 'sub'));

create policy favorites_insert_own
  on public.favorites for insert
  to authenticated
  with check (user_id = (select auth.jwt() ->> 'sub'));

create policy favorites_delete_own
  on public.favorites for delete
  to authenticated
  using (user_id = (select auth.jwt() ->> 'sub'));

insert into public.products (id, name, category, price, description, image_url)
values
  ('halo-75', 'Halo 75', 'Keyboards', 42.900,
   'Wireless mechanical keyboard', '/images/pixel-cloud-hero.webp'),
  ('luna-audio', 'Luna Audio', 'Audio', 35.500,
   'Studio-grade wireless headset', '/images/pixel-cloud-headset.webp'),
  ('drift-mouse', 'Drift', 'Mice', 22.750,
   'Ultra-light wireless mouse', '/images/pixel-cloud-mouse.webp'),
  ('echo-mic', 'Echo Studio', 'Studio', 29.900,
   'USB condenser microphone', '/images/pixel-cloud-mic.webp');
