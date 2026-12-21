-- Gulzara Studio store: catalogue, orders, reviews and enquiries.
-- Prices are stored in whole rupees. The browser never decides what a customer pays:
-- the create-order Edge Function reads prices from this table.

create table public.products (
  id integer primary key,              -- also the photo file name (<id>.jpg)
  sort integer not null unique,        -- position in the catalogue; the bag stores this position
  name text not null,
  price integer not null check (price > 0),
  category text not null,
  occasion text not null,
  active boolean not null default true
);

insert into public.products (id, sort, name, price, category, occasion) values
  (931162,  0, 'Blushing Garden',    1499, 'Bouquets',     'Birthday'),
  (264771,  1, 'The Keepsake Box',   2199, 'Gift Hampers', 'Thank You'),
  (1070850, 2, 'Rose & Vanilla',     1699, 'Cakes',        'Anniversary'),
  (931168,  3, 'Sunset Bloom',       1899, 'Flower Boxes', 'Birthday'),
  (264787,  4, 'A Little Something',  999, 'Gift Sets',    'Thank You'),
  (931177,  5, 'Petal Pink',         2499, 'Bouquets',     'Anniversary'),
  (4110004, 6, 'Ivory Cloud',        1199, 'Cakes',        'Birthday'),
  (1666065, 7, 'Celebration Trio',   3299, 'Gift Sets',    'Anniversary'),
  (2879814, 8, 'Autumn Muse',        1999, 'Bouquets',     'Thank You'),
  (1857157, 9, 'Pastel Party',       3999, 'Gift Hampers', 'Birthday');

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no text not null unique
    default 'GZ-' || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  status text not null default 'created' check (status in ('created', 'paid', 'failed')),
  amount integer not null check (amount > 0),            -- paise
  currency text not null default 'INR',
  buyer_email text not null,
  buyer_phone text not null,
  recipient_name text not null,
  recipient_phone text not null,
  address text not null,
  pin text not null,
  delivery_date date not null,
  note text,
  razorpay_order_id text unique,
  razorpay_payment_id text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index orders_status_created_idx on public.orders (status, created_at desc);

create table public.order_items (
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id integer not null references public.products (id),
  name text not null,
  unit_price integer not null,                          -- rupees, copied at order time
  quantity integer not null check (quantity between 1 and 20),
  primary key (order_id, product_id)
);

create table public.reviews (
  id bigint generated always as identity primary key,
  product_id integer not null references public.products (id),
  author text not null check (char_length(btrim(author)) between 1 and 50),
  rating integer not null check (rating between 1 and 5),
  body text not null check (char_length(btrim(body)) between 1 and 1200),
  published boolean not null default true,              -- set false in the dashboard to hide a review
  created_at timestamptz not null default now()
);
create index reviews_product_idx on public.reviews (product_id, created_at desc);

create table public.enquiries (
  id bigint generated always as identity primary key,
  email text not null check (char_length(email) between 3 and 254 and email like '%@%'),
  message text not null check (char_length(btrim(message)) between 1 and 1200),
  created_at timestamptz not null default now()
);

create view public.product_ratings with (security_invoker = true) as
  select product_id,
         count(*)::integer as count,
         round(avg(rating)::numeric, 1)::float as average
  from public.reviews
  where published
  group by product_id;

-- Row level security. Orders are only touched by Edge Functions with the service role,
-- so the public (anon) role gets no policies on them at all.
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.reviews enable row level security;
alter table public.enquiries enable row level security;

create policy "Catalogue is public" on public.products
  for select to anon, authenticated using (active);

create policy "Published reviews are public" on public.reviews
  for select to anon, authenticated using (published);

create policy "Anyone can post a review" on public.reviews
  for insert to anon, authenticated with check (published);

create policy "Anyone can send an enquiry" on public.enquiries
  for insert to anon, authenticated with check (true);

revoke all on public.orders, public.order_items from anon, authenticated;
revoke all on public.enquiries from anon, authenticated;
grant insert (email, message) on public.enquiries to anon, authenticated;
revoke all on public.reviews from anon, authenticated;
grant select on public.reviews to anon, authenticated;
grant insert (product_id, author, rating, body) on public.reviews to anon, authenticated;
revoke all on public.products from anon, authenticated;
grant select on public.products to anon, authenticated;
grant select on public.product_ratings to anon, authenticated;
