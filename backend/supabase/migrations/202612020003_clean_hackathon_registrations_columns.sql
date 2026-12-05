-- ============================================================================
-- Clean up duplicate columns in public.hackathon_registrations
-- Keeps one canonical column per form field (matching Google Sheets 1:1)
-- Migration: 202612020003_clean_hackathon_registrations_columns.sql
-- ============================================================================

-- 1. Make canonical columns safe for fresh database builds.
alter table public.hackathon_registrations
  add column if not exists team_leader_name text,
  add column if not exists email text,
  add column if not exists phone text,
  add column if not exists college text,
  add column if not exists track text,
  add column if not exists registration_status text default 'Submitted',
  add column if not exists leader_department text,
  add column if not exists leader_year text,
  add column if not exists leader_github text,
  add column if not exists leader_linkedin text,
  add column if not exists terms_version text,
  add column if not exists event_title text,
  add column if not exists razorpay_order_id text;

-- Backfill canonical columns from temporary duplicate columns when they exist.
do $$ begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'hackathon_registrations'
      and column_name = 'leader_name'
  ) then
    execute $sql$
update public.hackathon_registrations
set
  team_leader_name = coalesce(nullif(team_leader_name, ''), leader_name),
  email = coalesce(nullif(email, ''), leader_email),
  phone = coalesce(nullif(phone, ''), leader_phone),
  college = coalesce(nullif(college, ''), leader_college),
  track = coalesce(
    nullif(track, ''),
    case
      when coalesce(challenge_domain, '') <> '' and coalesce(challenge_name, '') <> ''
        then challenge_domain || ' — ' || challenge_name
      else coalesce(challenge_domain, challenge_name, '')
    end
  ),
  registration_status = coalesce(nullif(status, ''), registration_status, 'Submitted')
where
  team_leader_name is null
  or email is null
  or phone is null
  or college is null
  or track is null;
$sql$;
  end if;
end $$;

-- 2. Drop redundant duplicate columns
alter table public.hackathon_registrations
  drop column if exists leader_name,
  drop column if exists leader_email,
  drop column if exists leader_phone,
  drop column if exists leader_college,
  drop column if exists challenge_domain,
  drop column if exists challenge_name,
  drop column if exists status;

-- 3. Ensure canonical indexes exist
drop index if exists idx_hackathon_reg_leader_email;
create index if not exists idx_hackathon_reg_email on public.hackathon_registrations(email);
