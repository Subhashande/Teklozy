/**
 * Builds the database from the migrations on a real Postgres and checks what only a database
 * can prove. Needs psql and a server on which databases can be created:
 *   TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres npm run test:db
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { handleClubApplicationSubmit } from '../../backend/server/clubsApplyHandler.js';
import { handleHackathonRegistration } from '../../backend/server/hackathonRegisterHandler.js';
import { createFakeRazorpay, createFakeServices } from '../helpers/fakeServices.mjs';

const adminUrl = process.env.TEST_DATABASE_URL;
assert.ok(adminUrl, 'Set TEST_DATABASE_URL.');
const name = `teklozy_test_${process.pid}`;
const testUrl = new URL(adminUrl);
testUrl.pathname = `/${name}`;

const psql = (url, args, input) =>
  execFileSync('psql', [String(url), '-v', 'ON_ERROR_STOP=1', '-qtA', ...args], {
    input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
  }).trim();
const sql = (query) => psql(testUrl, ['-c', query]);
const refuses = (query, pattern) => assert.throws(() => sql(query), pattern);
const insert = (table, row) => {
  const literal = `'${JSON.stringify(row).replaceAll("'", "''")}'::json`;
  const columns = Object.keys(row).join(',');
  return `insert into ${table} (${columns}) select ${columns} from json_populate_record(null::${table}, ${literal})`;
};

const [ASHA, RAVI] = ['1', '2'].map((n) => `${n.repeat(8)}-1111-4111-8111-111111111111`);
let registration;
let application;

/** The rows that the real handlers write, captured from the in-memory database. */
async function captureRows() {
  const services = createFakeServices({ users: { asha: { id: ASHA, email: 'asha@example.com' } } });
  const restore = [];
  services.install({ after: (undo) => restore.push(undo) });
  const razorpay = createFakeRazorpay();
  const order = await razorpay.client.orders.create({
    amount: 29800, currency: 'INR', notes: { user_id: ASHA, event_id: 'teklozy-hackathon-2026' },
  });
  const common = { authHeader: 'Bearer asha', env: services.env, razorpayClient: razorpay.client };
  const member = { name: 'Kiran', email: 'k@example.com', phone: '9876543211', college: 'CIET' };
  const person = { fullName: 'Asha', phone: '9876543210', college: 'CIET', branch: 'CSE', currentYear: '3' };
  assert.equal((await handleHackathonRegistration({
    ...common,
    body: {
      ...person, ...razorpay.pay(order.id), teamName: 'Builders', teamSize: 2, teamMembers: [member],
      preferredDomain: 'Medical', challengeTitle: 'ClaimCare', termsAccepted: true,
    },
  })).statusCode, 201);
  assert.equal((await handleClubApplicationSubmit({
    ...common,
    body: {
      ...person, clubId: 'dev-club', degree: 'B.Tech', graduationYear: '2027', location: 'Guntur',
      primaryInterest: 'Web', reasonForJoining: 'Learn', skills: [{ name: 'React', level: 'Beginner' }],
      projects: [{ title: 'App' }], preferredDays: ['Saturday'], secondaryInterests: ['UX'], consentGiven: true,
    },
  })).statusCode, 201);
  [registration] = services.state.tables.hackathon_registrations;
  [application] = services.state.tables.club_applications;
  for (const undo of restore) undo();
}

describe('Database', () => {
  before(async () => {
    psql(adminUrl, ['-c', `create database ${name}`]);
    psql(testUrl, ['-f', 'test/db/supabase-stubs.sql']);
    const folder = 'backend/supabase/migrations';
    for (const file of fs.readdirSync(folder).sort()) psql(testUrl, ['-f', `${folder}/${file}`]);
    sql(`insert into auth.users (id, email) values ('${ASHA}', 'asha@example.com'), ('${RAVI}', 'ravi@example.com')`);
    await captureRows();
  });
  after(() => psql(adminUrl, ['-c', `drop database if exists ${name}`]));

  it('accepts the registration that the backend writes, once', () => {
    sql(insert('public.hackathon_registrations', registration));
    const copy = { ...registration, id: '99999999-9999-4999-8999-999999999999', registration_id: 'other' };
    refuses(insert('public.hackathon_registrations', copy), /hackathon_reg_user_event_uniq/);
    refuses(insert('public.hackathon_registrations', { ...copy, user_id: RAVI }), /hackathon_reg_(payment|order)_uniq/);
  });

  it('accepts the club application that the backend writes, and stops at two clubs', () => {
    const apply = (id, club_id) => insert('public.club_applications', { ...application, id, club_id });
    sql(apply('A1', 'dev-club'));
    refuses(apply('A2', 'dev-club'), /club_applications_email_club_unique/);
    sql(apply('A3', 'ai-data-club'));
    refuses(apply('A4', 'cyber-cloud-club'), /at most two club places/);
    sql(`update public.club_applications set status = 'Withdrawn' where id = 'A3'`);
    sql(apply('A4', 'cyber-cloud-club'));
  });

  it('never moves a payment backwards when webhooks arrive out of order', () => {
    const record = (status) =>
      `select public.record_hackathon_payment('${JSON.stringify({ payment_id: 'pay_9', order_id: 'o', user_id: ASHA, amount: 1, status, event: 'e' })}')`;
    for (const status of ['captured', 'authorized', 'failed']) sql(record(status));
    assert.equal(sql(`select status from public.hackathon_payment_ledger where razorpay_payment_id = 'pay_9'`), 'captured');
    assert.match(sql('select razorpay_payment_id, issue from public.audit_hackathon_payments()'), /pay_9\|paid_but_unregistered/);
  });

  it('lets a student read only their own rows, and write none directly', () => {
    const as = (user, query) => `set role authenticated; set t.uid = '${user}'; ${query}`;
    const count = 'select count(*) from public.hackathon_registrations';
    assert.equal(sql(as(ASHA, count)), '1');
    assert.equal(sql(as(RAVI, count)), '0');
    refuses(as(ASHA, `update public.hackathon_registrations set payment_status = 'Paid'`), /permission denied/);
    refuses(as(ASHA, `update public.profiles set role = 'management'`), /permission denied/);
    refuses(as(ASHA, 'select * from public.hackathon_payment_ledger'), /permission denied/);
  });

  it('refuses an event registration filed under another account', () => {
    const row = (student_id) => insert('public.event_registrations', {
      id: 'r1', event_id: 'none', event_title: 'E', student_id, full_name: 'Asha', email: 'a@b.in', phone: '1', college: 'c',
      degree: 'd', branch: 'b', current_year: '3', location: 'l', participation_type: 'Individual', team_size: 1,
      team_members: [], preferred_domain: 'x', technical_skills: [], experience_level: 'x', motivation: 'm', status: 'Submitted',
      created_at: '2026-01-01', updated_at: '2026-01-01',
    });
    const as = (query) => `set role authenticated; set t.uid = '${ASHA}'; ${query}`;
    refuses(as(row(RAVI)), /row-level security/);
    refuses(as(row(ASHA)), /foreign key/); // Past the policy; stopped only because event "none" does not exist.
  });
});
