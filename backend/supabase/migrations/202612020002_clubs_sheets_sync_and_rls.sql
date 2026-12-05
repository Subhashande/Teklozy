-- ============================================================================
-- Teklozy Clubs: Google Sheets Sync Tracking & RLS Policies
-- Migration: 202612020002_clubs_sheets_sync_and_rls.sql
-- ============================================================================

-- Add Google Sheets sync tracking columns to club_applications
alter table if exists public.club_applications
  add column if not exists sheets_synced boolean not null default false,
  add column if not exists sheets_sync_error text,
  add column if not exists sheets_synced_at timestamptz,
  add column if not exists sheets_worksheet_name text;

create index if not exists idx_club_applications_sheets_synced
  on public.club_applications(sheets_synced);

-- Enable RLS and grant authenticated role access
alter table if exists public.club_applications enable row level security;
grant usage on schema public to authenticated;
grant select, insert, update on public.club_applications to authenticated;

drop policy if exists "Students can view own club applications" on public.club_applications;
create policy "Students can view own club applications"
  on public.club_applications
  for select
  to authenticated
  using (auth.uid() = student_id);

drop policy if exists "Students can insert own club applications" on public.club_applications;
create policy "Students can insert own club applications"
  on public.club_applications
  for insert
  to authenticated
  with check (auth.uid() = student_id);

drop policy if exists "Admins and teachers can view all club applications" on public.club_applications;
create policy "Admins and teachers can view all club applications"
  on public.club_applications
  for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('management', 'teacher')
    )
  );

drop policy if exists "Admins and teachers can update club applications" on public.club_applications;
create policy "Admins and teachers can update club applications"
  on public.club_applications
  for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('management', 'teacher')
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('management', 'teacher')
    )
  );
