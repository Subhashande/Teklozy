-- ============================================================================
-- Teklozy Hackathon 2026: Verified Registration & Google Sheets Sync Schema
-- Migration: 202612020001_hackathon_registrations_rls_and_sheets_sync.sql
-- ============================================================================

create extension if not exists pgcrypto;

-- Ensure hackathon_registrations exists and has all required columns
create table if not exists public.hackathon_registrations (
  id uuid primary key default gen_random_uuid(),
  registration_id text unique,
  user_id uuid references auth.users(id) on delete set null,
  event_id text not null default 'teklozy-hackathon-2026',
  event_title text not null default 'Teklozy Hackathon 2026',
  team_name text not null,
  team_size integer not null check (team_size between 2 and 4),
  challenge_domain text not null,
  challenge_name text not null,
  leader_name text not null,
  leader_email text not null,
  leader_phone text not null,
  leader_college text not null,
  leader_department text,
  leader_year text,
  leader_github text,
  leader_linkedin text,
  participants jsonb not null default '[]'::jsonb,
  total_fee numeric(10, 2) not null default 0,
  payment_status text not null default 'Pending',
  payment_reference text,
  status text not null default 'Submitted',
  terms_version text default 'hackathon-2026-v2',
  sheets_synced boolean not null default false,
  sheets_sync_error text,
  sheets_synced_at timestamptz,
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

-- Add missing columns safely if table already existed with partial schema
alter table public.hackathon_registrations add column if not exists registration_id text unique;
alter table public.hackathon_registrations add column if not exists user_id uuid references auth.users(id) on delete set null;
alter table public.hackathon_registrations add column if not exists event_id text not null default 'teklozy-hackathon-2026';
alter table public.hackathon_registrations add column if not exists event_title text not null default 'Teklozy Hackathon 2026';
alter table public.hackathon_registrations add column if not exists team_name text;
alter table public.hackathon_registrations add column if not exists team_size integer;
alter table public.hackathon_registrations add column if not exists challenge_domain text;
alter table public.hackathon_registrations add column if not exists challenge_name text;
alter table public.hackathon_registrations add column if not exists leader_name text;
alter table public.hackathon_registrations add column if not exists leader_email text;
alter table public.hackathon_registrations add column if not exists leader_phone text;
alter table public.hackathon_registrations add column if not exists leader_college text;
alter table public.hackathon_registrations add column if not exists leader_department text;
alter table public.hackathon_registrations add column if not exists leader_year text;
alter table public.hackathon_registrations add column if not exists leader_github text;
alter table public.hackathon_registrations add column if not exists leader_linkedin text;
alter table public.hackathon_registrations add column if not exists participants jsonb not null default '[]'::jsonb;
alter table public.hackathon_registrations add column if not exists total_fee numeric(10, 2) not null default 0;
alter table public.hackathon_registrations add column if not exists payment_status text not null default 'Pending';
alter table public.hackathon_registrations add column if not exists payment_reference text;
alter table public.hackathon_registrations add column if not exists status text not null default 'Submitted';
alter table public.hackathon_registrations add column if not exists terms_version text default 'hackathon-2026-v2';
alter table public.hackathon_registrations add column if not exists sheets_synced boolean not null default false;
alter table public.hackathon_registrations add column if not exists sheets_sync_error text;
alter table public.hackathon_registrations add column if not exists sheets_synced_at timestamptz;
alter table public.hackathon_registrations add column if not exists created_at timestamptz not null default timezone('utc'::text, now());
alter table public.hackathon_registrations add column if not exists updated_at timestamptz not null default timezone('utc'::text, now());

-- Unique & lookup indexes
create index if not exists idx_hackathon_reg_user_id on public.hackathon_registrations(user_id);
create index if not exists idx_hackathon_reg_leader_email on public.hackathon_registrations(leader_email);
create index if not exists idx_hackathon_reg_sheets_synced on public.hackathon_registrations(sheets_synced);

-- Enable RLS
alter table public.hackathon_registrations enable row level security;

-- Grant authenticated users access (scoped by RLS to their own rows)
grant usage on schema public to authenticated;
grant select, insert, update on public.hackathon_registrations to authenticated;

-- RLS Policies
drop policy if exists "Authenticated users can view own hackathon registrations" on public.hackathon_registrations;
create policy "Authenticated users can view own hackathon registrations"
  on public.hackathon_registrations
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Authenticated users can insert own hackathon registrations" on public.hackathon_registrations;
create policy "Authenticated users can insert own hackathon registrations"
  on public.hackathon_registrations
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Authenticated users can update own hackathon registrations" on public.hackathon_registrations;
create policy "Authenticated users can update own hackathon registrations"
  on public.hackathon_registrations
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
