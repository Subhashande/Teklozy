-- Launch fixes: storage, payments audit, club seed ids, ledger status monotonicity,
-- duplicate prevention, browser grants, and two-club limit across applications/memberships.

-- 2. Remove the old broad resume upload policy.
drop policy if exists "Applicants can upload resume" on storage.objects;

-- 3. Restrict the payment audit function to the server role.
revoke all on function public.audit_hackathon_payments() from public, anon, authenticated;
grant execute on function public.audit_hackathon_payments() to service_role;

-- 5. Ensure the site club ids match the application data.
insert into public.clubs (id, slug, name, category, description, mission, expected_participation) values
  ('dev-club','development-club','Development Club','Software Engineering','A community of builders dedicated to production engineering standards, full-stack systems, and open-source sprints.','To transform theoretical programming knowledge into production-ready software engineering mastery through collaborative real-world projects.','4 to 6 hours per week (sprint meetups, async Discord collaboration, and code contributions).'),
  ('ai-data-club','ai-data-science-club','Artificial Intelligence & Data Science Club','Artificial Intelligence','The AI & Data Science Club unites students interested in transforming raw data into actionable insights and intelligent systems.','To empower students with deep theoretical comprehension and practical engineering capability in machine learning, deep learning, and intelligent data systems.','4 to 5 hours per week (paper reviews, lab notebooks, and project builds).'),
  ('design-creative-club','design-creative-club','Design & Creative Club','Product & Design','The Design & Creative Club brings together visual thinkers, UX researchers, product designers, and creative storytellers.','To cultivate human-centered design instincts, aesthetic excellence, and cross-functional product design expertise in student creators.','3 to 5 hours per week (design critiques, prototype sprints, and peer reviews).'),
  ('cyber-cloud-club','cybersecurity-cloud-club','Cybersecurity & Cloud Club','Security & DevOps','The Cybersecurity & Cloud Club is where students learn to secure the digital world and run resilient cloud workloads.','To build a generation of ethical security engineers and cloud architects capable of designing, auditing, and defending modern computing platforms.','4 to 5 hours per week (CTF practices, lab exercises, and security research).'),
  ('innovation-club','innovation-entrepreneurship-club','Innovation & Entrepreneurship Club','Venture & Product','Teklozy''s startup incubator track for validating customer problems, building lean MVPs, pitching to mentors, and launching student solutions.','To foster student entrepreneurship, commercial acumen, and customer empathy, turning technical skill into real-world business impact.','3 to 5 hours per week (pitch practice, mentor check-ins, and team strategy).')
 on conflict (id) do update set
  slug = excluded.slug,
  name = excluded.name,
  category = excluded.category,
  description = excluded.description,
  mission = excluded.mission,
  expected_participation = excluded.expected_participation;
delete from public.clubs c
where c.id in ('ai-club','cyber-club','design-club')
  and not exists (select 1 from public.club_applications a where a.club_id = c.id)
  and not exists (select 1 from public.club_memberships m where m.club_id = c.id);

-- 10. Keep ledger status from moving backwards.
create or replace function public.record_hackathon_payment(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare rank constant jsonb := '{"created":0,"failed":1,"authorized":2,"captured":3,"refunded":4}';
begin
  insert into public.hackathon_payment_ledger
    (razorpay_payment_id, razorpay_order_id, user_id, amount_paise, currency, status, webhook_event)
  values
    (p->>'payment_id', p->>'order_id', nullif(p->>'user_id','')::uuid,
     (p->>'amount')::int, 'INR', p->>'status', p->>'event')
  on conflict (razorpay_payment_id) do update set
    status = case
      when (rank->>excluded.status)::int > (rank->>public.hackathon_payment_ledger.status)::int
      then excluded.status else public.hackathon_payment_ledger.status
    end,
    user_id = coalesce(public.hackathon_payment_ledger.user_id, excluded.user_id),
    webhook_event = excluded.webhook_event,
    updated_at = now();
end $$;

revoke all on function public.record_hackathon_payment(jsonb) from public, anon, authenticated;
grant execute on function public.record_hackathon_payment(jsonb) to service_role;

-- 11. Block duplicate account, payment, and order registrations.
alter table public.hackathon_registrations add column if not exists razorpay_order_id text;
create unique index if not exists hackathon_reg_user_event_uniq
  on public.hackathon_registrations (user_id, event_id) where user_id is not null;
create unique index if not exists hackathon_reg_payment_uniq
  on public.hackathon_registrations (payment_reference) where payment_reference is not null;
create unique index if not exists hackathon_reg_order_uniq
  on public.hackathon_registrations (razorpay_order_id) where razorpay_order_id is not null;

-- 26. Reduce browser table grants.
revoke all on public.hackathon_registrations, public.club_applications from anon, authenticated;
grant select on public.hackathon_registrations, public.club_applications to authenticated;
grant select on public.profiles to authenticated;

-- 13. Count applications and memberships under one two-club limit.
create or replace function public.enforce_two_club_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  places int;
  self_app text := null;
  self_mem text := null;
begin
  if new.student_id is null then return new; end if;
  if tg_table_name = 'club_applications' then
    if new.status not in ('Submitted','Under Review','Shortlisted','Interview Scheduled','Waitlisted','Accepted') then return new; end if;
    self_app := new.id;
  else
    if coalesce(new.status, 'Active') <> 'Active' then return new; end if;
    self_mem := new.membership_id;
  end if;

  perform pg_advisory_xact_lock(hashtext('club-places:' || new.student_id::text));
  select count(distinct club_id) into places from (
    select club_id from public.club_applications
      where student_id = new.student_id
        and status in ('Submitted','Under Review','Shortlisted','Interview Scheduled','Waitlisted','Accepted')
        and id is distinct from self_app
    union
    select club_id from public.club_memberships
      where student_id = new.student_id and coalesce(status, 'Active') = 'Active'
        and membership_id is distinct from self_mem
  ) t where club_id <> new.club_id;

  if places >= 2 then
    raise exception 'You can hold at most two club places.' using errcode = 'P0001', hint = 'club_limit_reached';
  end if;
  return new;
end $$;

drop trigger if exists enforce_two_club_limit_trigger on public.club_memberships;
create trigger enforce_two_club_limit_trigger before insert or update on public.club_memberships
  for each row execute procedure public.enforce_two_club_limit();
