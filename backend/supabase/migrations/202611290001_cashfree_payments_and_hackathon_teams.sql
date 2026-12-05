-- ==============================================================================
-- Teklozy Hackathon 2026: Cashfree Payments & Structured Team Registration Schema
-- Migration: 202611290001_cashfree_payments_and_hackathon_teams.sql
-- ==============================================================================

-- 1. Hackathon Teams Table
create table if not exists public.hackathon_teams (
  id uuid primary key default gen_random_uuid(),
  registration_id text unique not null,
  team_name text not null,
  team_size integer not null check (team_size between 2 and 4),
  challenge_domain text not null check (challenge_domain in ('Agriculture', 'Medical', 'Finance')),
  challenge_name text not null,
  leader_name text not null,
  leader_email text not null,
  leader_phone text not null,
  leader_college text not null,
  leader_department text,
  leader_year text,
  leader_github text,
  leader_linkedin text,
  total_fee numeric(10, 2) not null check (total_fee = team_size * 150.00),
  payment_status text not null default 'Pending' check (payment_status in ('Pending', 'Paid', 'Failed', 'Refunded')),
  status text not null default 'Submitted' check (status in ('Submitted', 'Confirmed', 'Waitlisted', 'Cancelled')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Hackathon Participants Table (Members 2 to 4)
create table if not exists public.hackathon_participants (
  id uuid primary key default gen_random_uuid(),
  team_id uuid references public.hackathon_teams(id) on delete cascade not null,
  member_index integer not null check (member_index between 2 and 4),
  full_name text not null,
  email text not null,
  phone text not null,
  college text not null,
  department text,
  year_of_study text,
  github_url text,
  linkedin_url text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Cashfree Payment Orders Table
create table if not exists public.cashfree_orders (
  id uuid primary key default gen_random_uuid(),
  order_id text unique not null,
  team_id uuid references public.hackathon_teams(id) on delete cascade not null,
  registration_id text not null,
  order_amount numeric(10, 2) not null,
  order_currency text not null default 'INR',
  payment_session_id text,
  customer_id text not null,
  customer_email text not null,
  customer_phone text not null,
  order_status text not null default 'ACTIVE' check (order_status in ('ACTIVE', 'PAID', 'EXPIRED', 'FAILED', 'TERMINATED')),
  environment text not null default 'SANDBOX' check (environment in ('SANDBOX', 'PRODUCTION')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4. Payment Transactions Table
create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  order_id text references public.cashfree_orders(order_id) on delete cascade not null,
  cf_payment_id text unique,
  payment_amount numeric(10, 2) not null,
  payment_currency text not null default 'INR',
  payment_mode text,
  payment_status text not null check (payment_status in ('SUCCESS', 'FAILED', 'PENDING', 'USER_DROPPED', 'CANCELLED')),
  payment_time timestamp with time zone,
  bank_reference text,
  auth_id text,
  raw_response jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5. Webhook Audit Events Table (Idempotent Webhook Processing)
create table if not exists public.cashfree_webhook_events (
  id uuid primary key default gen_random_uuid(),
  event_id text unique not null,
  event_type text not null,
  order_id text not null,
  signature text,
  raw_payload jsonb not null,
  processed_at timestamp with time zone default timezone('utc'::text, now()) not null,
  status text not null default 'PROCESSED'
);

-- Indexes for Fast Querying & Uniqueness
create index if not exists idx_hackathon_teams_reg_id on public.hackathon_teams(registration_id);
create index if not exists idx_hackathon_teams_leader_email on public.hackathon_teams(leader_email);
create index if not exists idx_hackathon_participants_team_id on public.hackathon_participants(team_id);
create index if not exists idx_cashfree_orders_order_id on public.cashfree_orders(order_id);
create index if not exists idx_cashfree_orders_reg_id on public.cashfree_orders(registration_id);
create index if not exists idx_payment_transactions_cf_pay_id on public.payment_transactions(cf_payment_id);
create index if not exists idx_webhook_events_order_id on public.cashfree_webhook_events(order_id);

-- Enable Row Level Security (RLS)
alter table public.hackathon_teams enable row level security;
alter table public.hackathon_participants enable row level security;
alter table public.cashfree_orders enable row level security;
alter table public.payment_transactions enable row level security;
alter table public.cashfree_webhook_events enable row level security;

-- Public Anonymous Policies for Viewing / Creating Registrations
create policy "Allow anonymous creation of hackathon teams"
  on public.hackathon_teams for insert with check (true);

create policy "Allow reading confirmed teams"
  on public.hackathon_teams for select using (true);

create policy "Allow anonymous creation of participants"
  on public.hackathon_participants for insert with check (true);

create policy "Allow reading participants"
  on public.hackathon_participants for select using (true);

create policy "Allow reading cashfree orders"
  on public.cashfree_orders for select using (true);
