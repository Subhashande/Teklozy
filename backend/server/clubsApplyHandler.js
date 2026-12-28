import { canMove, isClubStatus } from './domain/clubStatus.js';
import { createDatabase, RAISED_BY_TRIGGER, UNIQUE_VIOLATION } from './lib/database.js';
import { AppError, withAppErrors } from './lib/errors.js';
import {
  isEmail,
  isPhone,
  LIMITS,
  list,
  normalizeEmail,
  normalizePhone,
  optionalText,
  text,
  textList,
  webUrl,
} from './lib/text.js';
import {
  appendClubApplications,
  CLUB_WORKSHEET_MAP,
  resolveClubWorksheetName,
  syncClubApplicationToSheet,
  updateClubApplicationSheetStatus,
} from './sheetsHandler.js';
import { syncPendingRows, syncSavedRecord } from './sheetsSync.js';
import { authenticate, authorize, generateRandomCode } from './supabaseAuth.js';

const TABLE = 'club_applications';
const MEMBERSHIP_ID = /^TK-MBR-[A-Z0-9-]{4,40}$/;

const REQUIRED_TEXT = [
  ['fullName', 'Full Name is required.'],
  ['college', 'College / Institution is required.'],
  ['degree', 'Degree is required.'],
  ['branch', 'Branch / Department is required.'],
  ['currentYear', 'Academic year is required.'],
  ['graduationYear', 'Graduation year is required.'],
  ['location', 'Location is required.'],
  ['primaryInterest', 'Primary interest / position is required.'],
  ['reasonForJoining', 'Motivation / reason for joining is required.'],
];

function validateClubApplication(body, email) {
  if (!body || typeof body !== 'object') return ['Invalid application payload.'];
  const errors = [];
  const clubId = text(body.clubId);
  if (!Object.hasOwn(CLUB_WORKSHEET_MAP, clubId)) errors.push(`Unsupported clubId "${clubId}".`);
  for (const [field, message] of REQUIRED_TEXT) if (!text(body[field])) errors.push(message);
  if (!isEmail(email)) errors.push('Valid email address is required.');
  if (!isPhone(normalizePhone(body.phone))) errors.push('Valid 10-digit phone number is required.');
  if (readSkills(body.skills).length === 0) errors.push('At least one skill is required.');
  if (body.consentGiven !== true) errors.push('Consent is required to submit a club application.');
  return errors;
}

const readSkills = (skills) =>
  list(skills)
    .map((skill) =>
      typeof skill === 'string'
        ? text(skill, LIMITS.short)
        : { name: text(skill?.name, LIMITS.short), proficiency: text(skill?.proficiency, LIMITS.short) || 'Beginner' }
    )
    .filter((skill) => (typeof skill === 'string' ? skill : skill.name));

const readProjects = (projects) =>
  list(projects)
    .filter((project) => project && typeof project === 'object')
    .map((project) => ({
      title: text(project.title),
      description: text(project.description, LIMITS.long),
      technologies: text(project.technologies),
      type: text(project.type, LIMITS.short),
      githubUrl: webUrl(project.githubUrl) || undefined,
      liveDemoUrl: webUrl(project.liveDemoUrl) || undefined,
    }));

/** A resume must sit directly inside the applicant's own folder. */
function readResumePath(value, userId) {
  const path = text(value, 500);
  if (!path) return null;
  const folder = `applicants/${userId}/`;
  if (!path.startsWith(folder) || !/^[A-Za-z0-9._-]+$/.test(path.slice(folder.length))) {
    throw new AppError(
      400,
      'Invalid resume storage path. Resumes must be uploaded under your own account folder.'
    );
  }
  return path;
}

function mapDbRowToClubApplication(r) {
  return {
    id: r.id,
    clubId: r.club_id,
    clubName: r.club_name,
    studentId: r.student_id,
    fullName: r.full_name,
    email: r.email,
    phone: r.phone,
    dateOfBirth: r.date_of_birth || undefined,
    college: r.college,
    degree: r.degree,
    branch: r.branch,
    currentYear: r.current_year,
    graduationYear: r.graduation_year,
    location: r.location,
    currentCourse: r.current_course,
    specialization: r.specialization,
    relevantCoursework: r.relevant_coursework,
    cgpaOrPercentage: r.cgpa_or_percentage || undefined,
    academicProjectsSummary: r.academic_projects_summary,
    certifications: r.certifications,
    clubSpecificInterests: r.club_specific_interests || [],
    primaryInterest: r.primary_interest,
    secondaryInterests: r.secondary_interests || [],
    reasonForJoining: r.reason_for_joining,
    learningGoals: r.learning_goals,
    expectedContributions: r.expected_contributions,
    skills: r.skills || [],
    projects: r.projects || [],
    hackathonExperience: r.hackathon_experience,
    communityExperience: r.community_experience || undefined,
    leadershipExperience: r.leadership_experience || undefined,
    resumeFileName: r.resume_file_name || undefined,
    resumeFileSize: r.resume_file_size || undefined,
    resumeStoragePath: r.resume_storage_path || undefined,
    hoursPerWeek: r.hours_per_week,
    preferredDays: r.preferred_days || [],
    workModePreference: r.work_mode_preference,
    willingnessMeetings: Boolean(r.willingness_meetings),
    willingnessCollaboration: Boolean(r.willingness_collaboration),
    availabilityNotes: r.availability_notes || undefined,
    status: r.status,
    consentGiven: Boolean(r.consent_given),
    reviewerNotes: r.reviewer_notes || [],
    membershipId: r.membership_id || undefined,
    membershipIssuedAt: r.membership_issued_at || undefined,
    sheetsSynced: Boolean(r.sheets_synced),
    sheetsSyncError: r.sheets_sync_error || undefined,
    sheetsSyncedAt: r.sheets_synced_at || undefined,
    sheetsWorksheetName: r.sheets_worksheet_name || undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function toRow(body, user, email) {
  const now = new Date().toISOString();
  const clubId = text(body.clubId);
  const worksheet = resolveClubWorksheetName(clubId);
  const resumeSize = Number(body.resumeFileSize);
  return {
    id: `TK-CLB-2026-${generateRandomCode(8)}`,
    club_id: clubId,
    club_name: worksheet,
    student_id: user.id,
    full_name: text(body.fullName, LIMITS.short),
    email,
    phone: normalizePhone(body.phone),
    date_of_birth: optionalText(body.dateOfBirth, LIMITS.short),
    college: text(body.college),
    degree: text(body.degree),
    branch: text(body.branch),
    current_year: text(body.currentYear),
    graduation_year: text(body.graduationYear),
    location: text(body.location),
    current_course: text(body.currentCourse || body.degree),
    specialization: text(body.specialization || body.branch),
    relevant_coursework: text(body.relevantCoursework, LIMITS.long),
    cgpa_or_percentage: optionalText(body.cgpaOrPercentage, LIMITS.short),
    academic_projects_summary: text(body.academicProjectsSummary, LIMITS.long),
    certifications: text(body.certifications, LIMITS.long),
    club_specific_interests: textList(body.clubSpecificInterests),
    primary_interest: text(body.primaryInterest),
    secondary_interests: textList(body.secondaryInterests),
    reason_for_joining: text(body.reasonForJoining, LIMITS.long),
    learning_goals: text(body.learningGoals, LIMITS.long),
    expected_contributions: text(body.expectedContributions, LIMITS.long),
    skills: readSkills(body.skills),
    projects: readProjects(body.projects),
    hackathon_experience: text(body.hackathonExperience, LIMITS.long) || 'None',
    community_experience: optionalText(body.communityExperience, LIMITS.long),
    leadership_experience: optionalText(body.leadershipExperience, LIMITS.long),
    resume_file_name: optionalText(body.resumeFileName),
    resume_file_size: Number.isSafeInteger(resumeSize) && resumeSize > 0 ? resumeSize : null,
    resume_storage_path: readResumePath(body.resumeStoragePath, user.id),
    hours_per_week: text(body.hoursPerWeek) || '4-6 hours',
    preferred_days: textList(body.preferredDays),
    work_mode_preference: text(body.workModePreference) || 'Hybrid',
    willingness_meetings: body.willingnessMeetings !== false,
    willingness_collaboration: body.willingnessCollaboration !== false,
    availability_notes: optionalText(body.availabilityNotes, LIMITS.long),
    status: 'Submitted',
    consent_given: true,
    reviewer_notes: [],
    sheets_synced: false,
    sheets_worksheet_name: worksheet,
    created_at: now,
    updated_at: now,
  };
}

const alreadyApplied = (clubName, existing) =>
  new AppError(
    409,
    `You have already applied to ${clubName}.${existing ? ` Application ID: ${existing.id}.` : ''}`,
    existing ? { existingApplicationId: existing.id } : {}
  );

const twoClubLimit = () => {
  throw new AppError(409, 'You can hold at most two club places at a time.');
};

const updatedElsewhere = () =>
  new AppError(409, 'This application was updated by another reviewer. Please refresh and try again.');

export const handleClubApplicationSubmit = withAppErrors(async ({ body, authHeader, env = process.env }) => {
  const { user } = await authenticate(
    authHeader,
    env,
    'Authentication required. Please log in before applying to a club.'
  );
  const email = normalizeEmail(user.email || body?.email);
  const errors = validateClubApplication(body, email);
  if (errors.length > 0) throw new AppError(400, errors[0], { errors });

  const row = toRow(body, user, email);
  const db = createDatabase(env);
  const findExisting = async () =>
    (await db.select(TABLE, {
      select: 'id,club_name,status',
      club_id: `eq.${row.club_id}`,
      email: `eq.${email}`,
      limit: '1',
    }))[0];

  const existing = await findExisting();
  if (existing) throw alreadyApplied(row.club_name, existing);

  // The database has the last word when two requests arrive together.
  const inserted = await db.insert(TABLE, row, {
    handled: { [UNIQUE_VIOLATION]: () => null, [RAISED_BY_TRIGGER]: twoClubLimit },
  });
  if (!inserted) throw alreadyApplied(row.club_name, await findExisting());

  const application = mapDbRowToClubApplication(inserted[0] || row);
  const worksheet = row.club_name;
  const sheetsSync = await syncSavedRecord({
    db,
    table: TABLE,
    id: application.id,
    sync: () => syncClubApplicationToSheet(application, env),
    extraState: { sheets_worksheet_name: worksheet },
  });
  return {
    statusCode: 201,
    body: {
      ok: true,
      application: {
        ...application,
        sheetsSynced: sheetsSync.synced,
        sheetsSyncedAt: sheetsSync.syncedAt,
        sheetsWorksheetName: worksheet,
      },
      sheetsSync: { ...sheetsSync, worksheet },
    },
  };
});

/**
 * Moves an application to a new status. The update only applies while the status is still the
 * one that was read, so two reviewers working at once cannot silently overwrite each other.
 */
async function moveApplication(db, current, status, extra = {}) {
  const rows = await db.update(TABLE, { status, updated_at: new Date().toISOString(), ...extra }, {
    params: { id: `eq.${current.id}`, status: `eq.${current.status}` },
    handled: { [RAISED_BY_TRIGGER]: twoClubLimit },
  });
  if (!rows[0]) throw updatedElsewhere();
  return rows[0];
}

async function copyStatusToSheet(application, env) {
  try {
    return await updateClubApplicationSheetStatus(application, env);
  } catch (error) {
    console.error('[Club Sheets Status Error]', application.id, error);
    return { updated: false, error: 'Google Sheets status sync failed.' };
  }
}

export const handleClubApplicationStatusUpdate = withAppErrors(async ({ body, authHeader, env = process.env }) => {
  const { user } = await authorize(
    authHeader,
    env,
    ['management', 'teacher', 'admin'],
    'Forbidden: admin or reviewer permissions required.'
  );
  const applicationId = text(body?.applicationId);
  const status = text(body?.status);
  if (!applicationId || !isClubStatus(status)) {
    throw new AppError(400, 'Valid applicationId and status are required.');
  }

  const db = createDatabase(env);
  const [current] = await db.select(TABLE, { select: '*', id: `eq.${applicationId}`, limit: '1' });
  if (!current) throw new AppError(404, 'Application not found.');
  if (body.expectedStatus && body.expectedStatus !== current.status) throw updatedElsewhere();

  const note = text(body.reviewerNote, LIMITS.long);
  const sameStatus = current.status === status;
  if (!sameStatus && !canMove(current.status, status)) {
    throw new AppError(409, `An application that is ${current.status} cannot be changed to ${status}.`);
  }

  let row = current;
  if (!sameStatus || note) {
    const extra = {};
    // A membership ID, once issued, is never replaced.
    if (status === 'Accepted' && !current.membership_id) {
      extra.membership_id = MEMBERSHIP_ID.test(body.membershipId || '')
        ? body.membershipId
        : `TK-MBR-2026-${generateRandomCode(8)}`;
      extra.membership_issued_at = new Date().toISOString();
    }
    if (note) {
      extra.reviewer_notes = [
        ...(Array.isArray(current.reviewer_notes) ? current.reviewer_notes : []),
        {
          id: `note-${generateRandomCode(8)}`,
          authorId: user.id,
          authorName: text(body.reviewerName, LIMITS.short) || 'Admissions Reviewer',
          note,
          createdAt: new Date().toISOString(),
        },
      ];
    }
    row = await moveApplication(db, current, status, extra);
  }

  const application = mapDbRowToClubApplication(row);
  return {
    statusCode: 200,
    body: { ok: true, application, sheetsUpdate: await copyStatusToSheet(application, env) },
  };
});

export const handleWithdrawClubApplication = withAppErrors(async ({ body, authHeader, env = process.env }) => {
  const { user } = await authenticate(authHeader, env);
  const applicationId = text(body?.applicationId);
  if (!applicationId) throw new AppError(400, 'applicationId is required.');

  const db = createDatabase(env);
  const [current] = await db.select(TABLE, {
    select: '*',
    id: `eq.${applicationId}`,
    student_id: `eq.${user.id}`,
    limit: '1',
  });
  if (!current) throw new AppError(404, 'Application not found for your account.');
  if (current.status === 'Withdrawn') {
    return { statusCode: 200, body: { ok: true, application: mapDbRowToClubApplication(current) } };
  }
  if (!canMove(current.status, 'Withdrawn')) {
    throw new AppError(409, `An application that is ${current.status} cannot be withdrawn.`);
  }

  const application = mapDbRowToClubApplication(await moveApplication(db, current, 'Withdrawn'));
  await copyStatusToSheet(application, env);
  return { statusCode: 200, body: { ok: true, application } };
});

export const handleRetryClubSheetsSync = withAppErrors(async ({ authHeader, env = process.env }) => {
  await authorize(
    authHeader,
    env,
    ['management', 'admin'],
    'Management permissions are required to trigger Sheets backfill.'
  );
  if (!env.GOOGLE_CLUBS_SHEET_ID) throw new AppError(400, 'GOOGLE_CLUBS_SHEET_ID is not configured.');

  const summary = await syncPendingRows({
    db: createDatabase(env),
    table: TABLE,
    groupBy: (row) => row.club_id,
    stateFor: (clubId) => ({ sheets_worksheet_name: CLUB_WORKSHEET_MAP[clubId] }),
    append: async (rows, clubId) => {
      const { worksheet, duplicates } = await appendClubApplications(clubId, rows.map(mapDbRowToClubApplication), env);
      return rows.map((row) => ({ id: row.id, clubId, worksheet, synced: true, duplicate: duplicates.has(row.id) }));
    },
  });
  return { statusCode: 200, body: { ok: true, ...summary } };
});
