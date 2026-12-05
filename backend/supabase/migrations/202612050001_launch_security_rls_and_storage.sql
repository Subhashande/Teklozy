-- ============================================================================
-- LAUNCH SECURITY HARDENING: RLS, STORAGE, TWO-CLUB LIMIT & SEEDING
-- Migration: 202612050001_launch_security_rls_and_storage.sql
-- ============================================================================

-- 1. Self-signup is ALWAYS 'student' (Mentor/Management must be provisioned by admin)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, institution_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.raw_user_meta_data ->> 'institution_name', new.raw_user_meta_data ->> 'college', ''),
    'student'
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    institution_name = excluded.institution_name,
    updated_at = now();
  return new;
end;
$$;

-- 2. Lock down hackathon_registrations: browser cannot INSERT/UPDATE/DELETE directly
do $$
begin
  if to_regclass('public.hackathon_registrations') is not null then
    alter table public.hackathon_registrations enable row level security;
    drop policy if exists "Users can insert own hackathon registrations" on public.hackathon_registrations;
    drop policy if exists "Users can update own hackathon registrations" on public.hackathon_registrations;
    drop policy if exists "Users can delete own hackathon registrations" on public.hackathon_registrations;
    drop policy if exists "Users can view own hackathon registrations" on public.hackathon_registrations;
    create policy "Users can view own hackathon registrations"
      on public.hackathon_registrations for select to authenticated
      using (user_id = auth.uid());
    revoke insert, update, delete on public.hackathon_registrations from anon, authenticated;
    grant select on public.hackathon_registrations to authenticated;
  end if;
end $$;

-- 3. Lock down club_applications: server-only writes, owner read by student_id only
do $$
begin
  if to_regclass('public.club_applications') is not null then
    alter table public.club_applications enable row level security;
    drop policy if exists "Anyone can submit club application" on public.club_applications;
    drop policy if exists "Students can read own club applications" on public.club_applications;
    create policy "Students can read own club applications"
      on public.club_applications for select to authenticated
      using (
        student_id = auth.uid()
        or exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.role in ('teacher', 'management')
        )
      );
    revoke insert, update, delete on public.club_applications from anon, authenticated;
    grant select on public.club_applications to authenticated;
  end if;
end $$;

-- 4. Enforce two-club limit with per-student advisory lock
create or replace function public.enforce_two_club_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  active_count integer;
begin
  if new.student_id is null then
    return new;
  end if;
  if tg_table_name = 'club_applications' and new.status in ('Draft', 'Rejected', 'Withdrawn') then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext(new.student_id::text));

  select count(*) into active_count
  from public.club_applications ca
  where ca.student_id = new.student_id
    and ca.id <> coalesce(new.id, '')
    and ca.status in ('Submitted', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Waitlisted', 'Accepted');

  if active_count >= 2 then
    raise exception 'Maximum of 2 active club applications or memberships allowed per student.'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

do $$
begin
  if to_regclass('public.club_applications') is not null then
    drop trigger if exists enforce_two_club_limit_trigger on public.club_applications;
    create trigger enforce_two_club_limit_trigger
      before insert or update on public.club_applications
      for each row execute procedure public.enforce_two_club_limit();
  end if;
end $$;

-- 5. Close all browser access to legacy Cashfree-era tables while preserving data
do $$
declare
  tbl text;
begin
  foreach tbl in array array['public.hackathon_teams', 'public.hackathon_participants', 'public.cashfree_orders'] loop
    if to_regclass(tbl) is not null then
      execute format('alter table %s enable row level security', tbl);
      execute format('revoke all on %s from anon, authenticated', tbl);
    end if;
  end loop;
end $$;

-- 6. Storage RLS for club-resumes: students upload/read only under applicants/<uid>/
do $$
begin
  if to_regclass('storage.objects') is not null then
    drop policy if exists "Students upload own club resumes" on storage.objects;
    drop policy if exists "Students read own club resumes" on storage.objects;
    create policy "Students upload own club resumes"
      on storage.objects for insert to authenticated
      with check (
        bucket_id = 'club-resumes'
        and (storage.foldername(name))[1] = 'applicants'
        and (storage.foldername(name))[2] = auth.uid()::text
      );
    create policy "Students read own club resumes"
      on storage.objects for select to authenticated
      using (
        bucket_id = 'club-resumes'
        and (
          (
            (storage.foldername(name))[1] = 'applicants'
            and (storage.foldername(name))[2] = auth.uid()::text
          )
          or exists (
            select 1 from public.profiles p
            where p.id = auth.uid() and p.role in ('teacher', 'management')
          )
        )
      );
  end if;
end $$;

-- 7. Seed the 5 official clubs idempotently for fresh DB rebuilds
do $$
begin
  if to_regclass('public.clubs') is not null then
    insert into public.clubs (id, slug, name, category, description, mission, expected_participation)
    values
      ('dev-club', 'dev-club', 'Dev & Coding Club', 'Engineering', 'Full-stack engineering, systems, and competitive programming.', 'Build production software together.', '4-6 hours/week'),
      ('ai-data-club', 'ai-data-science-club', 'Artificial Intelligence & Data Science Club', 'AI & ML', 'Applied machine learning, generative AI, and data pipelines.', 'Learn and apply AI responsibly.', '4-6 hours/week'),
      ('cyber-cloud-club', 'cybersecurity-cloud-club', 'Cybersecurity & Cloud Club', 'Security', 'AppSec, cloud infrastructure, and CTF labs.', 'Build and defend resilient systems.', '4-6 hours/week'),
      ('design-creative-club', 'design-creative-club', 'Design & Creative Club', 'Design', 'UI/UX systems, prototyping, and user research.', 'Design useful, delightful products.', '4-6 hours/week'),
      ('innovation-club', 'innovation-club', 'Startup & Innovation Club', 'Ventures', 'Product strategy, pitch sprints, and early-stage ventures.', 'Turn ideas into real products.', '4-6 hours/week')
    on conflict (id) do nothing;
  end if;
end $$;
