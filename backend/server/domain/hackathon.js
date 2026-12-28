import {
  hasUnsupportedCharacters,
  isEmail,
  isPhone,
  LIMITS,
  normalizeEmail,
  normalizePhone,
  optionalText,
  text,
  webUrl,
} from '../lib/text.js';

/** Rules of the hackathon. No network or database access here, so all of it is easy to test. */
export const HACKATHON = Object.freeze({
  eventId: 'teklozy-hackathon-2026',
  title: 'Teklozy Hackathon 2026',
  location: 'Chalapathi Institute of Engineering and Technology, Guntur',
  termsVersion: 'hackathon-2026-v2',
  feePerParticipantInr: 149,
  minTeamSize: 2,
  maxTeamSize: 4,
  tracks: Object.freeze(['Agriculture', 'Medical', 'Finance']),
  registrationClosesAt: '2026-12-15T23:59:59+05:30',
});

const TRACK_SEPARATOR = ' — ';

function getDeadline(env) {
  return new Date((env.HACKATHON_REGISTRATION_CLOSES_AT || '').trim() || HACKATHON.registrationClosesAt);
}

/** An unreadable date counts as closed: refusing a sign-up is safer than taking money by mistake. */
export function isRegistrationClosed(env = process.env, now = new Date()) {
  const deadline = getDeadline(env).getTime();
  if (!Number.isFinite(deadline)) {
    console.error('[Hackathon] HACKATHON_REGISTRATION_CLOSES_AT is not a valid date');
    return true;
  }
  return now.getTime() > deadline;
}

export function registrationClosedMessage(env = process.env) {
  const deadline = getDeadline(env);
  if (!Number.isFinite(deadline.getTime())) return 'Hackathon registration is closed.';
  const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' }).format(deadline);
  return `Hackathon registration closed on ${date}.`;
}

export function isValidTeamSize(teamSize) {
  return Number.isInteger(teamSize) && teamSize >= HACKATHON.minTeamSize && teamSize <= HACKATHON.maxTeamSize;
}

export function computeFeePaise(teamSize) {
  const size = Number(teamSize);
  return isValidTeamSize(size) ? size * HACKATHON.feePerParticipantInr * 100 : null;
}

export const joinTrack = (domain, challenge) => (challenge ? `${domain}${TRACK_SEPARATOR}${challenge}` : domain);

export function splitTrack(track) {
  const [domain = '', ...challenge] = String(track || '').split(TRACK_SEPARATOR);
  return { domain, challenge: challenge.join(TRACK_SEPARATOR) };
}

const missingName = (value) => !text(value) || hasUnsupportedCharacters(value);

function readMember(raw, position) {
  const member = raw && typeof raw === 'object' ? raw : {};
  return {
    name: text(member.name, LIMITS.short),
    email: normalizeEmail(member.email),
    phone: normalizePhone(member.phone),
    college: text(member.college),
    department: text(member.department),
    year: text(member.year, LIMITS.short),
    github: webUrl(member.github) || '',
    linkedin: webUrl(member.linkedin) || '',
    role: text(member.role, LIMITS.short) || `Member ${position}`,
  };
}

/**
 * Checks a registration form and returns it in clean form. The same function runs before the
 * payment and again before saving, so a form that is allowed to pay is one that can be saved.
 */
export function parseRegistration(body, accountEmail) {
  if (!body || typeof body !== 'object') return { errors: ['Invalid request body.'], value: null };

  const errors = [];
  const teamSize = Number(body.teamSize);
  const value = {
    fullName: text(body.fullName, LIMITS.short),
    email: normalizeEmail(accountEmail || body.email),
    phone: normalizePhone(body.phone),
    college: text(body.college),
    department: optionalText(body.branch),
    year: optionalText(body.currentYear, LIMITS.short),
    githubUrl: webUrl(body.githubUrl),
    linkedinUrl: webUrl(body.linkedinUrl),
    teamName: text(body.teamName, LIMITS.short),
    teamSize,
    domain: text(body.preferredDomain),
    challenge: text(body.challengeTitle || body.motivation),
    termsVersion: text(body.termsVersion, 60) || HACKATHON.termsVersion,
    members: [],
  };

  if (missingName(body.fullName)) errors.push('Team Leader full name is required (no emojis).');
  if (!isEmail(value.email)) errors.push('Valid Team Leader email is required.');
  if (!isPhone(value.phone)) errors.push('Valid 10-digit Team Leader phone number is required.');
  if (missingName(body.college)) errors.push('Team Leader college name is required (no emojis).');
  if (missingName(body.teamName)) errors.push('Team name is required (no emojis).');
  if (!isValidTeamSize(teamSize)) {
    errors.push(`Team size must be between ${HACKATHON.minTeamSize} and ${HACKATHON.maxTeamSize} participants.`);
  }
  if (!HACKATHON.tracks.includes(value.domain)) {
    errors.push('Please select a valid hackathon track (Agriculture, Medical, or Finance).');
  }
  if (!value.challenge) errors.push('Selected challenge is required.');
  if (body.termsAccepted !== true) {
    errors.push('You must accept the Hackathon Terms & Conditions (including the Non-Refundable Fee Policy).');
  }

  const memberCount = isValidTeamSize(teamSize) ? teamSize - 1 : 0;
  const rawMembers = Array.isArray(body.teamMembers) ? body.teamMembers : [];
  if (rawMembers.length < memberCount) {
    errors.push(`Details for all ${memberCount} additional team members are required.`);
  }

  // Sets keep the "is this one unique?" check constant-time per member.
  const seenEmails = new Set([value.email]);
  const seenPhones = new Set([value.phone]);
  for (let i = 0; i < memberCount; i += 1) {
    const position = i + 2;
    const raw = rawMembers[i] || {};
    const member = readMember(raw, position);
    if (missingName(raw.name)) errors.push(`Member ${position} full name is required (no emojis).`);

    if (!isEmail(member.email)) errors.push(`Member ${position} valid email is required.`);
    else if (seenEmails.has(member.email)) {
      errors.push(`Member ${position} email must be unique across all team members.`);
    }
    seenEmails.add(member.email);

    if (!isPhone(member.phone)) errors.push(`Member ${position} valid 10-digit phone is required.`);
    else if (seenPhones.has(member.phone)) {
      errors.push(`Member ${position} phone number must be unique across all team members.`);
    }
    seenPhones.add(member.phone);

    if (missingName(raw.college)) errors.push(`Member ${position} college name is required (no emojis).`);
    value.members.push(member);
  }

  return { errors, value };
}
