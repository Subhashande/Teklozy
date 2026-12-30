-- ============================================================================
-- BACKEND HARDENING
-- Migration: 202612280001_backend_hardening.sql
-- Safe to run more than once. Run after 202612060002.
-- ============================================================================

-- 1. The Sheets backfill reads "not synced yet, oldest first". These indexes hold only those rows,
--    so they stay small however many registrations there are.
drop index if exists public.idx_hackathon_reg_sheets_synced;
create index if not exists hackathon_reg_unsynced_idx
  on public.hackathon_registrations (created_at) where sheets_synced = false;

drop index if exists public.idx_club_applications_sheets_synced;
create index if not exists club_applications_unsynced_idx
  on public.club_applications (created_at) where sheets_synced = false;

-- 2. Used by the two-club limit, a student's own list, and the payment audit.
create index if not exists club_applications_student_idx on public.club_applications (student_id);
create index if not exists club_memberships_student_idx on public.club_memberships (student_id);
create index if not exists hackathon_ledger_user_idx on public.hackathon_payment_ledger (user_id);

-- 3. An event registration may not be filed under somebody else's account.
drop policy if exists "Anyone can submit event registration" on public.event_registrations;
create policy "Anyone can submit event registration"
  on public.event_registrations for insert
  to anon, authenticated
  with check (
    status = 'Submitted'
    and reviewer_notes is null
    and (student_id is null or student_id = auth.uid())
    and char_length(trim(full_name)) >= 2
    and char_length(trim(email)) >= 5
  );
