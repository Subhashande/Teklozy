import { HACKATHON, joinTrack, parseRegistration, splitTrack } from './domain/hackathon.js';
import { createDatabase } from './lib/database.js';
import { AppError, withAppErrors } from './lib/errors.js';
import { list, text } from './lib/text.js';
import { createRazorpayClient, verifyRazorpayOrderAndPayment } from './razorpayHandler.js';
import {
  alreadyRegistered,
  assertNotRegistered,
  findRegistration,
  insertRegistration,
  REGISTRATIONS_TABLE,
  toRegistration,
} from './registrationRepository.js';
import { appendHackathonRegistrations, syncHackathonRegistrationToSheet } from './sheetsHandler.js';
import { syncPendingRows, syncSavedRecord } from './sheetsSync.js';
import { authenticate, authorize, generateRandomCode, verifySupabaseAccessToken } from './supabaseAuth.js';

export { verifySupabaseAccessToken };

function parseOrThrow(body, user) {
  const { errors, value } = parseRegistration(body, user.email);
  if (errors.length > 0) throw new AppError(400, errors[0], { errors });
  return value;
}

/** Details that the website shows on the pass but that are not stored in their own columns. */
const passDetails = (form, body) => ({
  degree: text(body.degree) || 'B.Tech / Undergraduate',
  preferredDomain: form.domain,
  challengeTitle: form.challenge,
  technicalSkills: list(body.technicalSkills),
  experienceLevel: text(body.experienceLevel) || 'Intermediate',
  motivation: `Selected Challenge: ${form.challenge} (${form.domain})`,
});

function toRow(form, user, payment) {
  const now = new Date().toISOString();
  return {
    registration_id: `TK-EVT-2026-${generateRandomCode(8)}`,
    user_id: user.id,
    event_id: HACKATHON.eventId,
    event_title: HACKATHON.title,
    team_name: form.teamName,
    team_size: form.teamSize,
    track: joinTrack(form.domain, form.challenge),
    team_leader_name: form.fullName,
    email: form.email,
    phone: form.phone,
    college: form.college,
    leader_department: form.department,
    leader_year: form.year,
    leader_github: form.githubUrl,
    leader_linkedin: form.linkedinUrl,
    participants: form.members,
    total_fee: payment.amountPaise / 100,
    payment_status: 'Paid',
    payment_reference: payment.paymentId,
    razorpay_order_id: payment.orderId,
    registration_status: 'Confirmed',
    terms_version: form.termsVersion,
    sheets_synced: false,
    created_at: now,
    updated_at: now,
  };
}

/** The same payment sent twice (double click, retry, page reload) returns the saved registration. */
function repeatOrConflict(existing, user, paymentId, extras) {
  if (paymentId && existing.user_id === user.id && existing.payment_reference === paymentId) {
    return {
      statusCode: 200,
      body: { ok: true, idempotent: true, registration: toRegistration(existing, extras) },
    };
  }
  throw alreadyRegistered(existing);
}

/** Runs before payment: is this person free to register, and is the form complete? */
async function checkBeforePayment(db, user, body) {
  await assertNotRegistered(db, user);
  if ('teamSize' in body) parseOrThrow(body, user);
  return { statusCode: 200, body: { ok: true, eligible: true } };
}

export const handleHackathonRegistration = withAppErrors(async ({
  body,
  authHeader,
  env = process.env,
  razorpayClient = null,
}) => {
  const { user, token } = await authenticate(
    authHeader,
    env,
    'Authentication required. Please log in with Google, GitHub, or email first.'
  );
  const db = createDatabase(env, { userToken: token });
  if (body?.checkDuplicateOnly === true) return checkBeforePayment(db, user, body);

  const form = parseOrThrow(body, user);
  const extras = passDetails(form, body);
  const paymentId = text(body.razorpay_payment_id);

  const existing = await findRegistration(db, user);
  if (existing) return repeatOrConflict(existing, user, paymentId, extras);

  // The browser's word that a payment succeeded is never enough. Razorpay is asked directly.
  const client = razorpayClient || createRazorpayClient(env);
  if (!client) throw new AppError(503, 'Online payment is not available right now.');
  if (!body.razorpay_order_id || !paymentId || !body.razorpay_signature) {
    throw new AppError(400, 'Verified Razorpay payment is required to complete registration.');
  }
  const payment = await verifyRazorpayOrderAndPayment({
    razorpay_order_id: body.razorpay_order_id,
    razorpay_payment_id: paymentId,
    razorpay_signature: body.razorpay_signature,
    userId: user.id,
    teamSize: form.teamSize,
    env,
    razorpayClient: client,
  });
  if (!payment.valid) throw new AppError(payment.statusCode || 400, payment.error || 'Invalid Razorpay payment.');

  const saved = await insertRegistration(db, toRow(form, user, payment));
  if (!saved) {
    // Two requests arrived together and the unique index let only one through.
    const winner = await findRegistration(db, user);
    if (winner) return repeatOrConflict(winner, user, payment.paymentId, extras);
    throw new AppError(409, 'This payment has already been used for a registration.');
  }

  const registration = toRegistration(saved, extras);
  const sheetsSync = await syncSavedRecord({
    db,
    table: REGISTRATIONS_TABLE,
    id: saved.id,
    sync: () => {
      if (!env.GOOGLE_HACKATHON_SHEET_ID) throw new Error('GOOGLE_HACKATHON_SHEET_ID is not configured.');
      return syncHackathonRegistrationToSheet(registration, env);
    },
  });
  return { statusCode: 201, body: { ok: true, registration, sheetsSync } };
});

function toSheetRecord(r) {
  const { domain, challenge } = splitTrack(r.track);
  return {
    id: r.registration_id || r.id,
    createdAt: r.created_at,
    teamName: r.team_name,
    fullName: r.team_leader_name || r.leader_name,
    email: r.email || r.leader_email,
    phone: r.phone || r.leader_phone,
    college: r.college || r.leader_college,
    preferredDomain: domain || r.challenge_domain || '',
    challengeTitle: challenge || r.challenge_name || '',
    teamSize: r.team_size,
    teamMembers: r.participants || [],
    paymentStatus: r.payment_status,
    paymentReference: r.payment_reference || '',
    status: r.registration_status || r.status || 'Submitted',
    githubUrl: r.leader_github || '',
    linkedinUrl: r.leader_linkedin || '',
  };
}

/** Also used by scripts/backfill-hackathon-sheets.mjs, which runs with the server key. */
export async function syncPendingRegistrations(env, db = createDatabase(env)) {
  if (!env.GOOGLE_HACKATHON_SHEET_ID) throw new AppError(400, 'GOOGLE_HACKATHON_SHEET_ID is not configured.');
  return syncPendingRows({
    db,
    table: REGISTRATIONS_TABLE,
    append: async (rows) => {
      const { duplicates } = await appendHackathonRegistrations(rows.map(toSheetRecord), env);
      return rows.map((r) => ({ id: r.id, synced: true, duplicate: duplicates.has(r.registration_id || r.id) }));
    },
  });
}

export const handleRetryHackathonSheetsSync = withAppErrors(async ({ authHeader, env = process.env }) => {
  const { token } = await authorize(
    authHeader,
    env,
    ['management', 'admin'],
    'Management permissions are required to trigger Sheets backfill.'
  );
  const summary = await syncPendingRegistrations(env, createDatabase(env, { userToken: token }));
  return { statusCode: 200, body: { ok: true, ...summary } };
});
