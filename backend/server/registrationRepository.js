import { HACKATHON } from './domain/hackathon.js';
import { quoteFilterValue, UNIQUE_VIOLATION, UNKNOWN_COLUMN } from './lib/database.js';
import { AppError } from './lib/errors.js';
import { normalizeEmail } from './lib/text.js';

export const REGISTRATIONS_TABLE = 'hackathon_registrations';

/**
 * The registration that belongs to this account, if any. Only the verified login is used:
 * accepting an email from the request would let anyone look up who has registered.
 */
export async function findRegistration(db, user) {
  const filters = [`user_id.eq.${quoteFilterValue(user.id)}`];
  const email = normalizeEmail(user.email);
  if (email) filters.push(`email.eq.${quoteFilterValue(email)}`);
  const rows = await db.select(REGISTRATIONS_TABLE, { select: '*', or: `(${filters.join(',')})`, limit: '1' });
  return rows[0] || null;
}

export function alreadyRegistered(existing) {
  const id = existing.registration_id || existing.id;
  return new AppError(409, `You already have a hackathon registration (${id}) for team "${existing.team_name}".`, {
    existingRegistrationId: id,
  });
}

export async function assertNotRegistered(db, user) {
  const existing = await findRegistration(db, user);
  if (existing) throw alreadyRegistered(existing);
}

/** Saves a row. Returns null when a unique index says that it is already there. */
export async function insertRegistration(db, row) {
  const saved = await db.insert(REGISTRATIONS_TABLE, row, {
    handled: {
      [UNIQUE_VIOLATION]: () => null,
      [UNKNOWN_COLUMN]: () => {
        // The person has already paid, so a database that is one migration behind must not lose them.
        if (!('razorpay_order_id' in row)) throw new AppError(503, 'Registration is temporarily unavailable.');
        console.error('[Hackathon] razorpay_order_id column is missing. Run the latest migrations.');
        const { razorpay_order_id: _omitted, ...rest } = row;
        return insertRegistration(db, rest).then((result) => (result ? [result] : null));
      },
    },
  });
  return saved === null ? null : saved[0] || row;
}

/** Database row -> the shape used by the website. */
export function toRegistration(row, extras = {}) {
  return {
    id: row.registration_id || row.id,
    dbId: row.id,
    eventId: row.event_id || HACKATHON.eventId,
    eventTitle: row.event_title || HACKATHON.title,
    studentId: row.user_id,
    fullName: row.team_leader_name,
    email: row.email,
    phone: row.phone,
    college: row.college,
    branch: row.leader_department || '',
    currentYear: row.leader_year || '',
    location: HACKATHON.location,
    participationType: 'Team',
    teamName: row.team_name,
    teamSize: row.team_size,
    teamMembers: row.participants || [],
    githubUrl: row.leader_github || undefined,
    linkedinUrl: row.leader_linkedin || undefined,
    paymentAmount: row.total_fee,
    paymentStatus: row.payment_status,
    paymentReference: row.payment_reference || undefined,
    status: row.registration_status || 'Confirmed',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...extras,
  };
}
