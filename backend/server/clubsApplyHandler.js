import {
  generateRandomCode,
  getProfileRole,
  getSupabaseConfig,
  serviceHeaders,
  verifySupabaseAccessToken,
} from './supabaseAuth.js';
import {
  CLUB_WORKSHEET_MAP,
  resolveClubWorksheetName,
  syncClubApplicationToSheet,
  updateClubApplicationSheetStatus,
} from './sheetsHandler.js';

function generateClubApplicationId() {
  return `TK-CLB-2026-${generateRandomCode(8)}`;
}

function generateMembershipId() {
  return `TK-MBR-2026-${generateRandomCode(8)}`;
}

function validateClubApplicationPayload(body) {
  const errors = [];
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!body || typeof body !== 'object') {
    return ['Invalid application payload.'];
  }
  const clubId = String(body.clubId || '').trim();
  if (!CLUB_WORKSHEET_MAP[clubId]) {
    errors.push(`Unsupported clubId "${clubId}".`);
  }
  if (!String(body.fullName || '').trim()) errors.push('Full Name is required.');
  if (!emailRegex.test(String(body.email || '').trim())) errors.push('Valid email address is required.');
  if (!/^\d{10}$/.test(String(body.phone || '').replace(/\D/g, ''))) errors.push('Valid 10-digit phone number is required.');
  if (!String(body.college || '').trim()) errors.push('College / Institution is required.');
  if (!String(body.degree || '').trim()) errors.push('Degree is required.');
  if (!String(body.branch || '').trim()) errors.push('Branch / Department is required.');
  if (!String(body.currentYear || '').trim()) errors.push('Academic year is required.');
  if (!String(body.graduationYear || '').trim()) errors.push('Graduation year is required.');
  if (!String(body.location || '').trim()) errors.push('Location is required.');
  if (!String(body.primaryInterest || '').trim()) errors.push('Primary interest / position is required.');
  if (!String(body.reasonForJoining || '').trim()) errors.push('Motivation / reason for joining is required.');
  if (!Array.isArray(body.skills) || body.skills.length === 0) errors.push('At least one skill is required.');
  if (body.consentGiven !== true) errors.push('Consent is required to submit a club application.');

  if (body.resumeStoragePath && String(body.resumeStoragePath).startsWith('data:')) {
    errors.push('Invalid resume path.');
  }

  return errors;
}

async function isAdminOrReviewer(user, token, env = process.env) {
  const role = await getProfileRole(user?.id, token, env);
  return role === 'management' || role === 'teacher' || role === 'admin';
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

export async function handleClubApplicationSubmit({ body, authHeader, env = process.env }) {
  const token = (authHeader || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return { statusCode: 401, body: { ok: false, error: 'Authentication required. Please log in before applying to a club.' } };
  }

  const verifiedUser = await verifySupabaseAccessToken(token, env);
  if (!verifiedUser) {
    return { statusCode: 401, body: { ok: false, error: 'Your login session is invalid or expired. Please log in again.' } };
  }

  const validationErrors = validateClubApplicationPayload(body);
  if (validationErrors.length > 0) {
    return { statusCode: 400, body: { ok: false, error: validationErrors[0], errors: validationErrors } };
  }

  const clubId = String(body.clubId).trim();
  const worksheetName = resolveClubWorksheetName(clubId);
  const email = String(verifiedUser.email || body.email).trim().toLowerCase();
  const resumePath = body.resumeStoragePath ? String(body.resumeStoragePath).trim() : null;
  if (resumePath && !resumePath.startsWith(`applicants/${verifiedUser.id}/`)) {
    return {
      statusCode: 400,
      body: { ok: false, error: 'Invalid resume storage path. Resumes must be uploaded under your own account folder.' },
    };
  }

  const { supabaseUrl } = getSupabaseConfig(env);
  if (!env.SUPABASE_SECRET_KEY && !env.SUPABASE_SERVICE_ROLE_KEY) {
    return { statusCode: 503, body: { ok: false, error: 'Club applications are temporarily unavailable.' } };
  }
  const dbHeaders = serviceHeaders(env);

  // Duplicate check: same email + club_id
  const dupUrl = new URL(`${supabaseUrl}/rest/v1/club_applications`);
  dupUrl.searchParams.set('select', 'id,club_name,status');
  dupUrl.searchParams.set('club_id', `eq.${clubId}`);
  dupUrl.searchParams.set('email', `eq.${email}`);
  dupUrl.searchParams.set('limit', '1');

  const dupRes = await fetch(dupUrl.toString(), { headers: dbHeaders });
  if (dupRes.ok) {
    const existingRows = await dupRes.json();
    if (Array.isArray(existingRows) && existingRows.length > 0) {
      return {
        statusCode: 409,
        body: {
          ok: false,
          error: `You have already applied to ${worksheetName}. Application ID: ${existingRows[0].id}.`,
          existingApplicationId: existingRows[0].id,
        },
      };
    }
  }

  const id = generateClubApplicationId();
  const now = new Date().toISOString();

  const dbRow = {
    id,
    club_id: clubId,
    club_name: worksheetName,
    student_id: verifiedUser.id,
    full_name: String(body.fullName).trim(),
    email,
    phone: String(body.phone).trim(),
    date_of_birth: body.dateOfBirth ? String(body.dateOfBirth).trim() : null,
    college: String(body.college).trim(),
    degree: String(body.degree).trim(),
    branch: String(body.branch).trim(),
    current_year: String(body.currentYear).trim(),
    graduation_year: String(body.graduationYear).trim(),
    location: String(body.location).trim(),
    current_course: String(body.currentCourse || body.degree).trim(),
    specialization: String(body.specialization || body.branch).trim(),
    relevant_coursework: String(body.relevantCoursework || '').trim(),
    cgpa_or_percentage: body.cgpaOrPercentage ? String(body.cgpaOrPercentage).trim() : null,
    academic_projects_summary: String(body.academicProjectsSummary || '').trim(),
    certifications: String(body.certifications || '').trim(),
    club_specific_interests: Array.isArray(body.clubSpecificInterests) ? body.clubSpecificInterests : [],
    primary_interest: String(body.primaryInterest).trim(),
    secondary_interests: Array.isArray(body.secondaryInterests) ? body.secondaryInterests : [],
    reason_for_joining: String(body.reasonForJoining).trim(),
    learning_goals: String(body.learningGoals || '').trim(),
    expected_contributions: String(body.expectedContributions || '').trim(),
    skills: Array.isArray(body.skills) ? body.skills : [],
    projects: Array.isArray(body.projects) ? body.projects : [],
    hackathon_experience: String(body.hackathonExperience || 'None').trim(),
    community_experience: body.communityExperience ? String(body.communityExperience).trim() : null,
    leadership_experience: body.leadershipExperience ? String(body.leadershipExperience).trim() : null,
    resume_file_name: body.resumeFileName ? String(body.resumeFileName).trim() : null,
    resume_file_size: body.resumeFileSize ? Number(body.resumeFileSize) : null,
    resume_storage_path: body.resumeStoragePath ? String(body.resumeStoragePath).trim() : null,
    hours_per_week: String(body.hoursPerWeek || '4-6 hours').trim(),
    preferred_days: Array.isArray(body.preferredDays) ? body.preferredDays : [],
    work_mode_preference: String(body.workModePreference || 'Hybrid').trim(),
    willingness_meetings: body.willingnessMeetings !== false,
    willingness_collaboration: body.willingnessCollaboration !== false,
    availability_notes: body.availabilityNotes ? String(body.availabilityNotes).trim() : null,
    status: 'Submitted',
    consent_given: true,
    reviewer_notes: [],
    sheets_synced: false,
    sheets_worksheet_name: worksheetName,
    created_at: now,
    updated_at: now,
  };

  const insertRes = await fetch(`${supabaseUrl}/rest/v1/club_applications`, {
    method: 'POST',
    headers: { ...dbHeaders, Prefer: 'return=representation' },
    body: JSON.stringify(dbRow),
  });

  if (!insertRes.ok) {
    const errBody = await insertRes.json().catch(() => ({}));
    return {
      statusCode: insertRes.status >= 400 ? insertRes.status : 500,
      body: {
        ok: false,
        error: errBody.message || errBody.hint || 'Failed to save club application to Supabase.',
        code: errBody.code,
      },
    };
  }

  const insertedRows = await insertRes.json().catch(() => [dbRow]);
  const savedRow = Array.isArray(insertedRows) && insertedRows[0] ? insertedRows[0] : dbRow;
  let application = mapDbRowToClubApplication(savedRow);

  // Sync to the club's dedicated worksheet in "Teklozy – Club Registrations 2026"
  let sheetsSync = { synced: false, worksheet: worksheetName, error: null };
  try {
    const sheetRes = await syncClubApplicationToSheet(application, env);
    const syncedAt = new Date().toISOString();
    sheetsSync = { synced: true, worksheet: worksheetName, error: null, details: sheetRes };
    application = {
      ...application,
      sheetsSynced: true,
      sheetsSyncedAt: syncedAt,
      sheetsWorksheetName: worksheetName,
    };

    await fetch(`${supabaseUrl}/rest/v1/club_applications?id=eq.${encodeURIComponent(application.id)}`, {
      method: 'PATCH',
      headers: dbHeaders,
      body: JSON.stringify({
        sheets_synced: true,
        sheets_sync_error: null,
        sheets_synced_at: syncedAt,
        sheets_worksheet_name: worksheetName,
      }),
    }).catch(() => undefined);
  } catch (sheetErr) {
    const msg = sheetErr instanceof Error ? sheetErr.message : 'Google Sheets sync failed.';
    sheetsSync = { synced: false, worksheet: worksheetName, error: msg };
    application = { ...application, sheetsSynced: false, sheetsSyncError: msg, sheetsWorksheetName: worksheetName };
    console.error('[Teklozy Club Sheets Sync Error]', application.id, msg);

    await fetch(`${supabaseUrl}/rest/v1/club_applications?id=eq.${encodeURIComponent(application.id)}`, {
      method: 'PATCH',
      headers: dbHeaders,
      body: JSON.stringify({
        sheets_synced: false,
        sheets_sync_error: msg,
        sheets_worksheet_name: worksheetName,
      }),
    }).catch(() => undefined);
  }

  return {
    statusCode: 201,
    body: { ok: true, application, sheetsSync },
  };
}

export async function handleClubApplicationStatusUpdate({ body, authHeader, env = process.env }) {
  const token = (authHeader || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return { statusCode: 401, body: { ok: false, error: 'Admin authentication required.' } };
  }
  const verifiedUser = await verifySupabaseAccessToken(token, env);
  if (!verifiedUser) {
    return { statusCode: 401, body: { ok: false, error: 'Invalid or expired access token.' } };
  }
  const allowed = await isAdminOrReviewer(verifiedUser, token, env);
  if (!allowed) {
    return { statusCode: 403, body: { ok: false, error: 'Forbidden: admin or reviewer permissions required.' } };
  }

  const applicationId = String(body?.applicationId || '').trim();
  const newStatus = String(body?.status || '').trim();
  const validStatuses = ['Draft', 'Submitted', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Accepted', 'Waitlisted', 'Rejected', 'Withdrawn'];
  if (!applicationId || !validStatuses.includes(newStatus)) {
    return { statusCode: 400, body: { ok: false, error: 'Valid applicationId and status are required.' } };
  }

  const { supabaseUrl } = getSupabaseConfig(env);
  if (!env.SUPABASE_SECRET_KEY && !env.SUPABASE_SERVICE_ROLE_KEY) {
    return { statusCode: 503, body: { ok: false, error: 'Club application updates are temporarily unavailable.' } };
  }
  const dbHeaders = serviceHeaders(env);

  const now = new Date().toISOString();
  const patchBody = {
    status: newStatus,
    updated_at: now,
  };
  if (newStatus === 'Accepted') {
    patchBody.membership_id = body.membershipId || generateMembershipId();
    patchBody.membership_issued_at = now;
  }

  const expectedStatus = body?.expectedStatus ? String(body.expectedStatus).trim() : '';
  const patchUrl = new URL(`${supabaseUrl}/rest/v1/club_applications`);
  patchUrl.searchParams.set('id', `eq.${applicationId}`);
  if (expectedStatus) {
    patchUrl.searchParams.set('status', `eq.${expectedStatus}`);
  }

  const patchRes = await fetch(patchUrl.toString(), {
    method: 'PATCH',
    headers: { ...dbHeaders, Prefer: 'return=representation' },
    body: JSON.stringify(patchBody),
  });

  if (!patchRes.ok) {
    const err = await patchRes.json().catch(() => ({}));
    return { statusCode: patchRes.status, body: { ok: false, error: err.message || 'Failed to update application status.' } };
  }

  const updatedRows = await patchRes.json();
  if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
    if (expectedStatus) {
      return {
        statusCode: 409,
        body: { ok: false, error: 'This application was updated by another reviewer. Please refresh and try again.' },
      };
    }
    return { statusCode: 404, body: { ok: false, error: 'Application not found.' } };
  }

  const updatedApp = mapDbRowToClubApplication(updatedRows[0]);
  let sheetsUpdate = { updated: false };
  try {
    sheetsUpdate = await updateClubApplicationSheetStatus(updatedApp, env);
  } catch (err) {
    sheetsUpdate = { updated: false, error: err instanceof Error ? err.message : 'Sheets status sync failed' };
  }

  return {
    statusCode: 200,
    body: { ok: true, application: updatedApp, sheetsUpdate },
  };
}

export async function handleWithdrawClubApplication({ body, authHeader, env = process.env }) {
  const token = (authHeader || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return { statusCode: 401, body: { ok: false, error: 'Authentication required.' } };
  }
  const verifiedUser = await verifySupabaseAccessToken(token, env);
  if (!verifiedUser) {
    return { statusCode: 401, body: { ok: false, error: 'Invalid or expired access token.' } };
  }

  const applicationId = String(body?.applicationId || '').trim();
  if (!applicationId) {
    return { statusCode: 400, body: { ok: false, error: 'applicationId is required.' } };
  }

  const { supabaseUrl } = getSupabaseConfig(env);
  if (!env.SUPABASE_SECRET_KEY && !env.SUPABASE_SERVICE_ROLE_KEY) {
    return { statusCode: 503, body: { ok: false, error: 'Club application withdrawal is temporarily unavailable.' } };
  }
  const dbHeaders = serviceHeaders(env);

  const now = new Date().toISOString();
  const patchRes = await fetch(
    `${supabaseUrl}/rest/v1/club_applications?id=eq.${encodeURIComponent(applicationId)}&student_id=eq.${encodeURIComponent(verifiedUser.id)}`,
    {
      method: 'PATCH',
      headers: { ...dbHeaders, Prefer: 'return=representation' },
      body: JSON.stringify({ status: 'Withdrawn', updated_at: now }),
    }
  );

  if (!patchRes.ok) {
    return { statusCode: patchRes.status, body: { ok: false, error: 'Failed to withdraw application.' } };
  }
  const rows = await patchRes.json();
  if (!Array.isArray(rows) || rows.length === 0) {
    return { statusCode: 404, body: { ok: false, error: 'Application not found for your account.' } };
  }

  const updatedApp = mapDbRowToClubApplication(rows[0]);
  try {
    await updateClubApplicationSheetStatus(updatedApp, env);
  } catch {
    // Non-destructive if Sheets fails
  }

  return { statusCode: 200, body: { ok: true, application: updatedApp } };
}

export async function handleRetryClubSheetsSync({ authHeader, env = process.env }) {
  const { supabaseUrl, anonKey, serviceRoleKey } = getSupabaseConfig(env);
  const token = (authHeader || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return { statusCode: 401, body: { ok: false, error: 'Authentication required.' } };
  }
  const user = await verifySupabaseAccessToken(token, env);
  if (!user) return { statusCode: 401, body: { ok: false, error: 'Invalid or expired token.' } };
  const role = await getProfileRole(user.id, token, env);
  if (role !== 'management' && role !== 'admin') {
    return { statusCode: 403, body: { ok: false, error: 'Management permissions are required to trigger Sheets backfill.' } };
  }
  if (!env.GOOGLE_CLUBS_SHEET_ID) {
    return { statusCode: 400, body: { ok: false, error: 'GOOGLE_CLUBS_SHEET_ID is not configured.' } };
  }

  if (!env.SUPABASE_SECRET_KEY && !env.SUPABASE_SERVICE_ROLE_KEY) {
    return { statusCode: 503, body: { ok: false, error: 'Club Sheets sync is temporarily unavailable.' } };
  }
  const dbHeaders = serviceHeaders(env);

  const res = await fetch(`${supabaseUrl}/rest/v1/club_applications?sheets_synced=eq.false&order=created_at.asc`, {
    headers: dbHeaders,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    return { statusCode: res.status, body: { ok: false, error: err.message || 'Failed to query unsynced applications.' } };
  }

  const rows = await res.json();
  const results = [];
  for (const r of rows) {
    const app = mapDbRowToClubApplication(r);
    try {
      const sheetRes = await syncClubApplicationToSheet(app, env);
      await fetch(`${supabaseUrl}/rest/v1/club_applications?id=eq.${encodeURIComponent(app.id)}`, {
        method: 'PATCH',
        headers: dbHeaders,
        body: JSON.stringify({
          sheets_synced: true,
          sheets_sync_error: null,
          sheets_synced_at: new Date().toISOString(),
          sheets_worksheet_name: sheetRes.worksheet,
        }),
      });
      results.push({ id: app.id, clubId: app.clubId, worksheet: sheetRes.worksheet, synced: true });
    } catch (err) {
      results.push({ id: app.id, clubId: app.clubId, synced: false, error: err instanceof Error ? err.message : 'Sync failed' });
    }
  }

  return { statusCode: 200, body: { ok: true, count: rows.length, results } };
}
