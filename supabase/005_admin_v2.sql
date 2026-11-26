-- ═══════════════════════════════════════════════════════════════════════
--  BAROMAAZ — admin dashboard v2
--  Adds: coupons, customer enquiries (inquiries), abandoned carts, product badges,
--        Shiprocket tracking columns and coupon/discount columns on orders.
--  Run once: Supabase → SQL Editor → New query → paste this file → Run. Safe to re-run.
-- ═══════════════════════════════════════════════════════════════════════

-- Product badge shown on the shop and in the admin ("No Tag" = null)
alter table public.products add column if not exists badge text;
alter table public.products drop constraint if exists products_badge_check;
alter table public.products add constraint products_badge_check
  check (badge is null or badge in ('new','bestseller','trending','sale','limited'));

-- Orders: Shiprocket + coupons
alter table public.orders add column if not exists shiprocket_order_id    text;
alter table public.orders add column if not exists shiprocket_shipment_id text;
alter table public.orders add column if not exists shiprocket_status      text;   -- 'pushed' | 'failed'
alter table public.orders add column if not exists shiprocket_error       text;
alter table public.orders add column if not exists coupon_code            text;
alter table public.orders add column if not exists discount               int not null default 0;

-- Coupons
create table if not exists public.coupons (
  id            uuid primary key default gen_random_uuid(),
  code          text unique not null,
  kind          text not null check (kind in ('percent','flat')),
  value         int  not null check (value > 0),
  min_order     int  not null default 0,
  max_discount  int,                       -- cap for percent coupons (null = no cap)
  usage_limit   int,                       -- null = unlimited
  used_count    int  not null default 0,
  expires_at    timestamptz,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now()
);

-- Contact-form enquiries
create table if not exists public.inquiries (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  email       text,
  phone       text,
  topic       text,
  message     text not null,
  status      text not null default 'new' check (status in ('new','replied','closed')),
  created_at  timestamptz not null default now()
);
create index if not exists inquiries_created_idx on public.inquiries (created_at desc);

-- Abandoned carts (a shopper typed their phone/email at checkout but never ordered)
create table if not exists public.abandoned_carts (
  id          uuid primary key default gen_random_uuid(),
  session_id  text unique not null,
  name        text,
  email       text,
  phone       text,
  items       jsonb not null default '[]',
  total       int  not null default 0,
  status      text not null default 'open' check (status in ('open','recovered')),
  contacted   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists abandoned_status_idx on public.abandoned_carts (status, updated_at desc);

-- Only the server (service role) touches these tables.
alter table public.coupons         enable row level security;
alter table public.inquiries       enable row level security;
alter table public.abandoned_carts enable row level security;
