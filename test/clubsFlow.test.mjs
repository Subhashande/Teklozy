import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  handleClubApplicationStatusUpdate,
  handleClubApplicationSubmit,
  handleRetryClubSheetsSync,
  handleWithdrawClubApplication,
} from '../backend/server/clubsApplyHandler.js';
import { canMove, isClubStatus } from '../backend/server/domain/clubStatus.js';
import { createFakeServices } from './helpers/fakeServices.mjs';

const STUDENT = '11111111-1111-4111-8111-111111111111';
const application = (overrides = {}) => ({
  clubId: 'dev-club', fullName: 'Asha', phone: '9876543210', college: 'CIET', degree: 'B.Tech', branch: 'CSE',
  currentYear: '3', graduationYear: '2027', location: 'Guntur', primaryInterest: 'Web', reasonForJoining: 'Learn',
  skills: ['React'], consentGiven: true, ...overrides,
});

function setup(t) {
  const services = createFakeServices({
    users: {
      asha: { id: STUDENT, email: 'asha@example.com' },
      other: { id: 'other', email: 'other@example.com' },
      admin: { id: 'admin', email: 'admin@example.com' },
    },
    roles: { admin: 'management' },
  });
  services.install(t);
  const call = (handler, who) => (body) => handler({ body, authHeader: `Bearer ${who}`, env: services.env });
  return {
    ...services,
    rows: services.state.tables.club_applications,
    apply: call(handleClubApplicationSubmit, 'asha'),
    review: call(handleClubApplicationStatusUpdate, 'admin'),
    withdraw: call(handleWithdrawClubApplication, 'asha'),
    withdrawAsOther: call(handleWithdrawClubApplication, 'other'),
    backfill: call(handleRetryClubSheetsSync, 'admin'),
  };
}
async function applied(t) {
  const app = setup(t);
  const { body } = await app.apply(application());
  return { ...app, id: body.application.id };
}

describe('Club applications', () => {
  it('saves one application when the form is sent twice at once', async (t) => {
    const app = setup(t);
    const codes = (await Promise.all([app.apply(application()), app.apply(application())])).map((r) => r.statusCode);
    assert.deepEqual(codes.sort(), [201, 409]);
    assert.equal(app.rows.length, 1);
  });

  it('explains the two-club limit that the database enforces', async (t) => {
    const app = setup(t);
    app.state.intercept = (url, method) =>
      method === 'POST' && url.pathname.endsWith('club_applications')
        ? new Response(JSON.stringify({ code: 'P0001' }), { status: 400 })
        : undefined;
    const res = await app.apply(application());
    assert.equal(res.statusCode, 409);
    assert.match(res.body.error, /two club/);
  });

  it('refuses resume paths outside the own folder', async (t) => {
    const app = setup(t);
    for (const path of ['applicants/other/cv.pdf', `applicants/${STUDENT}/../other/cv.pdf`, 'data:application/pdf;x']) {
      assert.equal((await app.apply(application({ resumeStoragePath: path }))).statusCode, 400, path);
    }
    const good = await app.apply(application({ resumeStoragePath: `applicants/${STUDENT}/17_cv.pdf` }));
    assert.equal(good.statusCode, 201);
  });

  it('drops script links and club names inherited from Object', async (t) => {
    const app = setup(t);
    const project = { title: 'App', githubUrl: 'javascript:alert(1)', liveDemoUrl: 'javascript:alert(2)' };
    await app.apply(application({ projects: [project] }));
    assert.doesNotMatch(JSON.stringify(app.rows[0].projects), /javascript/);
    assert.equal((await app.apply(application({ clubId: 'constructor' }))).statusCode, 400);
  });
});

describe('What reviewers get to see', () => {
  it('has the resume location, skill levels and demo links in the database and the sheet', async (t) => {
    const app = setup(t);
    const resumeStoragePath = `applicants/${STUDENT}/17_cv.pdf`;
    await app.apply(application({
      resumeStoragePath,
      skills: [{ name: 'React', proficiency: 'Advanced' }],
      projects: [{ title: 'App', liveDemoUrl: 'https://app.example.com' }],
    }));
    assert.equal(app.rows[0].resume_storage_path, resumeStoragePath);
    assert.deepEqual(app.rows[0].skills, [{ name: 'React', proficiency: 'Advanced' }]);
    const row = app.state.sheets.get('Development Club')[1];
    assert.ok(row.includes('React (Advanced)'));
    assert.ok(row.includes('App (https://app.example.com)'));
    assert.ok(row.includes(resumeStoragePath));
  });
});

describe('Reviewing applications', () => {
  it('saves the status, membership and note, and updates the sheet row', async (t) => {
    const app = await applied(t);
    const res = await app.review({ applicationId: app.id, status: 'Accepted', reviewerNote: 'Strong portfolio' });
    assert.equal(res.statusCode, 200);
    assert.match(app.rows[0].membership_id, /^TK-MBR-2026-/);
    assert.equal(app.rows[0].reviewer_notes[0].note, 'Strong portfolio');
    const row = app.state.sheets.get('Development Club')[1];
    assert.equal(row[2], 'Accepted');
    assert.equal(row[24], app.rows[0].membership_id);
  });

  it('keeps the same membership ID when someone is accepted again', async (t) => {
    const app = await applied(t);
    const first = await app.review({ applicationId: app.id, status: 'Accepted' });
    await app.review({ applicationId: app.id, status: 'Waitlisted' });
    const again = await app.review({ applicationId: app.id, status: 'Accepted', membershipId: 'TK-MBR-OTHER' });
    assert.equal(again.body.application.membershipId, first.body.application.membershipId);
  });

  it('lets only one of two reviewers win', async (t) => {
    const app = await applied(t);
    const results = await Promise.all(
      ['Accepted', 'Rejected'].map((status) => app.review({ applicationId: app.id, status }))
    );
    assert.deepEqual(results.map((r) => r.statusCode).sort(), [200, 409]);
  });

  it('refuses a change based on an old status', async (t) => {
    const app = await applied(t);
    const res = await app.review({ applicationId: app.id, status: 'Accepted', expectedStatus: 'Shortlisted' });
    assert.equal(res.statusCode, 409);
  });

  it('cannot bring back an application that the student withdrew', async (t) => {
    const app = await applied(t);
    assert.equal((await app.withdraw({ applicationId: app.id })).statusCode, 200);
    assert.equal((await app.withdraw({ applicationId: app.id })).statusCode, 200, 'withdrawing twice is harmless');
    assert.equal((await app.review({ applicationId: app.id, status: 'Accepted' })).statusCode, 409);
    assert.equal(app.rows[0].status, 'Withdrawn');
  });

  it('lets students withdraw only their own application, and not after a rejection', async (t) => {
    const app = await applied(t);
    assert.equal((await app.withdrawAsOther({ applicationId: app.id })).statusCode, 404);
    await app.review({ applicationId: app.id, status: 'Rejected' });
    assert.equal((await app.withdraw({ applicationId: app.id })).statusCode, 409);
  });
});

describe('Status graph', () => {
  const all = ['Draft', 'Submitted', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Accepted', 'Waitlisted', 'Rejected', 'Withdrawn'];
  it('knows every status, and nothing leads out of Withdrawn or back to Draft', () => {
    for (const status of all) {
      assert.ok(isClubStatus(status));
      assert.equal(canMove('Withdrawn', status), false);
      assert.equal(canMove(status, 'Draft'), false);
      assert.equal(canMove(status, status), false);
    }
    assert.equal(isClubStatus('Hacked'), false);
  });
});

describe('Copying clubs to Google Sheets in bulk', () => {
  it('groups by club, skips rows already there, and reports a bad club without stopping the rest', async (t) => {
    const app = setup(t);
    const add = (id, club_id) => app.rows.push({ id, club_id, sheets_synced: false, status: 'Submitted' });
    add('a', 'dev-club'); add('b', 'ai-data-club'); add('c', 'dev-club'); add('d', 'old-club');
    app.state.sheets.set('Development Club', [['Application ID'], ['a']]);
    const { body } = await app.backfill();
    const byId = Object.fromEntries(body.results.map((r) => [r.id, r]));
    assert.equal(byId.a.duplicate, true);
    assert.equal(byId.c.synced, true);
    assert.equal(byId.b.synced, true);
    assert.equal(byId.d.synced, false);
    assert.equal(app.state.sheets.get('Development Club').length, 3);
  });
});
