-- ============================================================================
-- HACKATHON PAYMENT LEDGER (WEBHOOKS) & LAUNCH AUDIT HELPERS
-- Migration: 202612050002_hackathon_payment_ledger.sql
-- ============================================================================

create table if not exists public.hackathon_payment_ledger (
  id uuid primary key default gen_random_uuid(),
  razorpay_payment_id text unique,
  razorpay_order_id text,
  user_id uuid references auth.users(id) on delete set null,
  event_id text not null default 'teklozy-hackathon-2026',
  amount_paise integer not null default 0,
  currency text not null default 'INR',
  status text not null default 'unknown',
  webhook_event text,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.hackathon_payment_ledger enable row level security;
revoke all on public.hackathon_payment_ledger from anon, authenticated;

-- Organiser helper: list captured payments with no registration or duplicate payments
create or replace function public.audit_hackathon_payments()
returns table (
  razorpay_payment_id text,
  razorpay_order_id text,
  user_id uuid,
  amount_paise integer,
  issue text
)
language sql
security definer
set search_path = ''
as $$
  select
    l.razorpay_payment_id,
    l.razorpay_order_id,
    l.user_id,
    l.amount_paise,
    case
      when r.id is null then 'paid_but_unregistered'
      else 'duplicate_payment'
    end as issue
  from public.hackathon_payment_ledger l
  left join public.hackathon_registrations r
    on r.payment_reference = l.razorpay_payment_id
  where l.status = 'captured'
    and (
      r.id is null
      or exists (
        select 1 from public.hackathon_payment_ledger l2
        where l2.user_id = l.user_id
          and l2.status = 'captured'
          and l2.razorpay_payment_id <> l.razorpay_payment_id
      )
    );
$$;
