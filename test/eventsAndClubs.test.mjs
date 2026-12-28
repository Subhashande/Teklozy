import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('TEKLOZY Events & Programs Ecosystem', () => {
  const migrationContent = fs.readFileSync(
    path.resolve('backend/supabase/migrations/202611170001_events_and_clubs_ecosystem.sql'),
    'utf8'
  );

  it('includes database migration tables and RLS policies for events', () => {
    assert.match(migrationContent, /create table if not exists public\.events/);
    assert.match(migrationContent, /create table if not exists public\.event_registrations/);
    assert.match(migrationContent, /create table if not exists public\.event_schedules/);
    assert.match(migrationContent, /alter table public\.events enable row level security/);
    assert.match(migrationContent, /alter table public\.event_registrations enable row level security/);
  });
});

describe('TEKLOZY Student Clubs Ecosystem & Intelligent Segregation', () => {
  const clubsServiceContent = fs.readFileSync(path.resolve('src/lib/clubsService.ts'), 'utf8');
  const storageServiceContent = fs.readFileSync(path.resolve('src/lib/storageService.ts'), 'utf8');
  const migrationContent = fs.readFileSync(
    path.resolve('backend/supabase/migrations/202611170001_events_and_clubs_ecosystem.sql'),
    'utf8'
  );

  it('defines the 5 initial proposed student clubs', () => {
    assert.match(clubsServiceContent, /name:\s*'Development Club'/);
    assert.match(clubsServiceContent, /name:\s*'Artificial Intelligence & Data Science Club'/);
    assert.match(clubsServiceContent, /name:\s*'Design & Creative Club'/);
    assert.match(clubsServiceContent, /name:\s*'Cybersecurity & Cloud Club'/);
    assert.match(clubsServiceContent, /name:\s*'Innovation & Entrepreneurship Club'/);
  });

  it('generates unique application ID format TK-CLB-2026-XXXXX', () => {
    assert.match(clubsServiceContent, /`TK-CLB-2026-\${rand}`/);
  });

  it('implements intelligent student segregation and transparent classification tags', () => {
    assert.match(clubsServiceContent, /function filterApplicants/);
    assert.match(clubsServiceContent, /function computeApplicantSegregationTags/);
    assert.match(clubsServiceContent, /Full-Stack Specialist/);
    assert.match(clubsServiceContent, /UI\/UX & Prototyping/);
    assert.match(clubsServiceContent, /Cloud & DevOps/);
  });


  it('enforces secure private resume storage in club-resumes bucket with 5MB limit', () => {
    assert.match(storageServiceContent, /RESUME_BUCKET = 'club-resumes'/);
    assert.match(storageServiceContent, /MAX_RESUME_SIZE_BYTES = 5 \* 1024 \* 1024/);
    assert.match(storageServiceContent, /validateResumeFile/);
    assert.match(storageServiceContent, /application\/pdf/);
    assert.match(migrationContent, /insert into storage\.buckets \(id, name, public/);
    assert.match(migrationContent, /'club-resumes'/);
  });

  it('includes database migration tables and RLS policies for clubs and applications', () => {
    assert.match(migrationContent, /create table if not exists public\.clubs/);
    assert.match(migrationContent, /create table if not exists public\.club_applications/);
    assert.match(migrationContent, /create table if not exists public\.club_memberships/);
    assert.match(migrationContent, /alter table public\.clubs enable row level security/);
    assert.match(migrationContent, /alter table public\.club_applications enable row level security/);
    assert.match(migrationContent, /alter table public\.club_memberships enable row level security/);
  });

  it('shows no invented ratings or member statistics on club cards', () => {
    const clubsLandingContent = fs.readFileSync(path.resolve('src/components/clubs/ClubsLandingView.tsx'), 'utf8');
    assert.doesNotMatch(clubsLandingContent, /4\.9 ★/);
    assert.doesNotMatch(clubsLandingContent, /Hard Level/);
  });
});
