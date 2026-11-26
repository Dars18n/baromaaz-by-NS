-- ═══════════════════════════════════════════════════════════════════════
--  BAROMAAZ — admin dashboard v2
--  Adds: coupons, customer inquiries, abandoned carts, subscriber status,
--        product badges/tags, Shiprocket + coupon fields on orders.
--  Run once: Supabase → SQL Editor → New query → paste this file → Run.
--  Safe to re-run. (Run it BEFORE deploying the new code.)
-- ═══════════════════════════════════════════════════════════════════════

-- ───────────── Coupons ─────────────
create table if not exists public.coupons (
  id             uuid primary key default gen_random_uuid(),
  code           text unique not null,                       -- always stored in CAPITALS
  discount_type  text not null default 'percentage' check (discount_type in ('percentage','flat')),
  discount_value int  not null check (discount_value > 0),   -- 10 = 10% (percentage) or ₹10 (flat)
  min_order      int  not null default 0,                    -- minimum items total in ₹ (0 = no minimum)
  is_active      boolean not null default true,
  created_at     timestamptz not null default now()
);

-- ───────────── Contact-form inquiries ─────────────
create table if not exists public.inquiries (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  email       text,
  phone       text,
  subject     text not null,
  message     text not null,
  status      text not null default 'new' check (status in ('new','read','resolved')),
  created_at  timestamptz not null default now()
);
create index if not exists inquiries_created_idx on public.inquiries (created_at desc);

-- ───────────── Abandoned carts (one row per browser session) ─────────────
create table if not exists public.abandoned_carts (
  id             uuid primary key default gen_random_uuid(),
  session_id     text unique not null,
  customer_name  text,
  email          text,
  phone          text,
  items          jsonb not null default '[]'::jsonb,         -- [{slug,name,size,qty,price,image}]
  cart_total     int  not null default 0,
  status         text not null default 'active' check (status in ('active','contacted','recovered','converted')),
  created_at     timestamptz not null default now(),
  last_active_at timestamptz not null default now()
);
create index if not exists abandoned_carts_active_idx on public.abandoned_carts (last_active_at desc);

-- ───────────── Newsletter subscribers: status ─────────────
alter table public.newsletter_subscribers add column if not exists status text not null default 'active';

-- ───────────── Product tags / badges ─────────────
alter table public.products add column if not exists badge text;
alter table public.products drop constraint if exists products_badge_check;
alter table public.products add constraint products_badge_check
  check (badge is null or badge in ('new','bestseller','trending','sale','limited'));

-- ───────────── Orders: coupon + Shiprocket ─────────────
alter table public.orders add column if not exists coupon_code            text;
alter table public.orders add column if not exists discount               int not null default 0;
alter table public.orders add column if not exists shiprocket_status      text;   -- 'success' | 'failed' | null (not pushed)
alter table public.orders add column if not exists shiprocket_order_id    text;
alter table public.orders add column if not exists shiprocket_shipment_id text;
alter table public.orders add column if not exists shiprocket_awb         text;
alter table public.orders add column if not exists shiprocket_error       text;
alter table public.orders drop constraint if exists orders_shiprocket_status_check;
alter table public.orders add constraint orders_shiprocket_status_check
  check (shiprocket_status is null or shiprocket_status in ('success','failed'));

-- ═══════════════ Security ═══════════════
-- No public policies: these tables are only touched by the server (service_role key).
alter table public.coupons         enable row level security;
alter table public.inquiries       enable row level security;
alter table public.abandoned_carts enable row level security;
