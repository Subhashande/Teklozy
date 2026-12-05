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
      ('dev-club', 'development-club', 'Development Club', 'Software Engineering', 'A community of builders dedicated to production engineering standards, full-stack systems, and open-source sprints.', 'To transform theoretical programming knowledge into production-ready software engineering mastery through collaborative real-world projects.', '4 to 6 hours per week (sprint meetups, async Discord collaboration, and code contributions).'),
      ('ai-data-club', 'ai-data-science-club', 'Artificial Intelligence & Data Science Club', 'Artificial Intelligence', 'The AI & Data Science Club unites students interested in transforming raw data into actionable insights and intelligent systems.', 'To empower students with deep theoretical comprehension and practical engineering capability in machine learning, deep learning, and intelligent data systems.', '4 to 5 hours per week (paper reviews, lab notebooks, and project builds).'),
      ('design-creative-club', 'design-creative-club', 'Design & Creative Club', 'Product & Design', 'The Design & Creative Club brings together visual thinkers, UX researchers, product designers, and creative storytellers.', 'To cultivate human-centered design instincts, aesthetic excellence, and cross-functional product design expertise in student creators.', '3 to 5 hours per week (design critiques, prototype sprints, and peer reviews).'),
      ('cyber-cloud-club', 'cybersecurity-cloud-club', 'Cybersecurity & Cloud Club', 'Security & DevOps', 'The Cybersecurity & Cloud Club is where students learn to secure the digital world and run resilient cloud workloads.', 'To build a generation of ethical security engineers and cloud architects capable of designing, auditing, and defending modern computing platforms.', '4 to 5 hours per week (CTF practices, lab exercises, and security research).'),
      ('innovation-club', 'innovation-entrepreneurship-club', 'Innovation & Entrepreneurship Club', 'Venture & Product', 'Teklozy''s startup incubator track for validating customer problems, building lean MVPs, pitching to mentors, and launching student solutions.', 'To foster student entrepreneurship, commercial acumen, and customer empathy, turning technical skill into real-world business impact.', '3 to 5 hours per week (pitch practice, mentor check-ins, and team strategy).')
    on conflict (id) do update set
      slug = excluded.slug,
      name = excluded.name,
      category = excluded.category,
      description = excluded.description,
      mission = excluded.mission,
      expected_participation = excluded.expected_participation;
  end if;
end $$;
