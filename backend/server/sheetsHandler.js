import { sanitizeSheetCell, sheetsApi, valuesPath } from './google/sheetsClient.js';

export { getGoogleAccessToken, sanitizeSheetCell } from './google/sheetsClient.js';

export const HACKATHON_SHEET_HEADERS = [
  'Registration ID',
  'Registration Date',
  'Team Name',
  'Team Leader',
  'Participant 1',
  'Participant 1 Email',
  'Participant 1 Phone',
  'Participant 2',
  'Participant 2 Email',
  'Participant 2 Phone',
  'Participant 3',
  'Participant 3 Email',
  'Participant 3 Phone',
  'Participant 4',
  'Participant 4 Email',
  'Participant 4 Phone',
  'College',
  'Track',
  'Team Size',
  'Payment Status',
  'Payment Reference',
  'Registration Status',
  'GitHub URL',
  'LinkedIn URL',
];

export const CLUB_WORKSHEET_MAP = Object.freeze({
  'dev-club': 'Development Club',
  'ai-data-club': 'Artificial Intelligence & Data Science Club',
  'design-creative-club': 'Design & Creative Club',
  'cyber-cloud-club': 'Cybersecurity & Cloud Club',
  'innovation-club': 'Innovation & Entrepreneurship Club',
});

export function resolveClubWorksheetName(clubId) {
  const worksheet = CLUB_WORKSHEET_MAP[String(clubId || '').trim()];
  if (!worksheet) {
    throw new Error(`Unsupported or unrecognized club ID: "${clubId}". Cannot map to a club worksheet.`);
  }
  return worksheet;
}

export const CLUBS_SHEET_HEADERS = [
  'Application ID',
  'Application Timestamp',
  'Status',
  'Club Name',
  'Student Name',
  'Email',
  'Phone',
  'College',
  'Degree',
  'Branch / Department',
  'Academic Year',
  'Graduation Year',
  'Location',
  'Primary Interest / Position',
  'Club Specific Interests',
  'Skills',
  'Projects / GitHub / Portfolio URLs',
  'Previous Experience',
  'Motivation',
  'Learning Goals',
  'Expected Contributions',
  'Resume File / Storage Path',
  'Hours / Week',
  'Work Mode',
  'Membership ID',
];

const toCells = (row) => row.map((value) => sanitizeSheetCell(value));

const appendRows = (spreadsheetId, tab, rows, env) =>
  sheetsApi(`${valuesPath(spreadsheetId, tab, 'A1')}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, {
    method: 'POST',
    body: { values: rows.map(toCells) },
    env,
  });

export async function createGoogleSpreadsheet(title, headers, tabName = 'Registrations', env = process.env) {
  const created = await sheetsApi('', {
    method: 'POST',
    body: {
      properties: { title },
      sheets: [{ properties: { title: tabName, gridProperties: { frozenRowCount: 1 } } }],
    },
    env,
  });
  const { spreadsheetId } = created;
  const sheetId = created.sheets?.[0]?.properties?.sheetId ?? 0;

  await appendRows(spreadsheetId, tabName, [headers], env);
  await sheetsApi(`/${spreadsheetId}:batchUpdate`, {
    method: 'POST',
    body: {
      requests: [
        {
          repeatCell: {
            range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
            cell: {
              userEnteredFormat: {
                backgroundColor: { red: 0.027, green: 0.102, blue: 0.188 },
                textFormat: { foregroundColor: { red: 1, green: 1, blue: 1 }, bold: true },
              },
            },
            fields: 'userEnteredFormat(backgroundColor,textFormat)',
          },
        },
      ],
    },
    env,
  });
  return {
    spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
  };
}

async function listTabs(spreadsheetId, env) {
  const meta = await sheetsApi(`/${spreadsheetId}?fields=sheets.properties.title`, { env });
  return (meta.sheets || []).map((sheet) => sheet.properties?.title);
}

/** Writes the header row if the tab is empty. Returns the tab to use. */
export async function ensureSheetHeaders(spreadsheetId, headers, tabName = 'Registrations', env = process.env) {
  let tab = tabName;
  let existing;
  try {
    existing = await sheetsApi(valuesPath(spreadsheetId, tab, 'A1:Z1'), { env });
  } catch (error) {
    if (error.status !== 400) throw error;
    // 400 means that there is no tab of this name, so the first tab is used instead.
    tab = (await listTabs(spreadsheetId, env))[0] || 'Sheet1';
    existing = await sheetsApi(valuesPath(spreadsheetId, tab, 'A1:Z1'), { env });
  }
  if (!existing.values?.[0]?.length) await appendRows(spreadsheetId, tab, [headers], env);
  return tab;
}

/** The IDs in column A, in sheet order. */
async function readRecordIds(spreadsheetId, tab, env) {
  const data = await sheetsApi(valuesPath(spreadsheetId, tab, 'A2:A'), { env });
  return (Array.isArray(data.values) ? data.values : []).map((row) => String(row?.[0] || '').trim());
}

/**
 * Appends the rows whose ID (first cell) is not in the sheet yet. Column A is read once into a
 * Set, so n new rows against m existing ones cost O(n + m) and at most three Google calls,
 * rather than several calls for every row.
 */
export async function appendMissingRows(spreadsheetId, rows, { tab, headers, env = process.env }) {
  if (!spreadsheetId) throw new Error('Missing spreadsheetId for Google Sheets append.');
  const resolvedTab = await ensureSheetHeaders(spreadsheetId, headers, tab, env);
  const seen = new Set(await readRecordIds(spreadsheetId, resolvedTab, env));
  const duplicates = new Set();
  const missing = [];
  for (const row of rows) {
    const id = String(row[0] ?? '').trim();
    if (seen.has(id)) {
      duplicates.add(id);
    } else {
      seen.add(id);
      missing.push(row);
    }
  }
  if (missing.length > 0) await appendRows(spreadsheetId, resolvedTab, missing, env);
  return { tab: resolvedTab, appended: missing.length, duplicates };
}

function toHackathonRow(registration) {
  const members = Array.isArray(registration.teamMembers) ? registration.teamMembers : [];
  const p2 = members[0] || {};
  const p3 = members[1] || {};
  const p4 = members[2] || {};
  const trackLabel = registration.challengeTitle
    ? `${registration.preferredDomain || ''} — ${registration.challengeTitle}`
    : (registration.preferredDomain || '');

  return [
    registration.id,
    registration.createdAt || new Date().toISOString(),
    registration.teamName || '',
    registration.fullName || '',
    registration.fullName || '',
    registration.email || '',
    registration.phone || '',
    p2.name || '',
    p2.email || '',
    p2.phone || '',
    p3.name || '',
    p3.email || '',
    p3.phone || '',
    p4.name || '',
    p4.email || '',
    p4.phone || '',
    registration.college || '',
    trackLabel,
    registration.teamSize || 1,
    registration.paymentStatus || 'Pending',
    registration.paymentReference || registration.orderId || '',
    registration.status || 'Submitted',
    registration.githubUrl || '',
    registration.linkedinUrl || '',
  ];
}

export const appendHackathonRegistrations = (registrations, env = process.env) =>
  appendMissingRows((env.GOOGLE_HACKATHON_SHEET_ID || '').trim(), registrations.map(toHackathonRow), {
    tab: 'Registrations',
    headers: HACKATHON_SHEET_HEADERS,
    env,
  });

export async function syncHackathonRegistrationToSheet(registration, env = process.env) {
  const { tab, duplicates } = await appendHackathonRegistrations([registration], env);
  return { tab, duplicate: duplicates.size > 0 };
}

export async function ensureWhitelistedClubTab(spreadsheetId, tabName, env = process.env) {
  if (!Object.values(CLUB_WORKSHEET_MAP).includes(tabName)) {
    throw new Error(`Refusing to create non-whitelisted worksheet tab: ${tabName}`);
  }
  if ((await listTabs(spreadsheetId, env)).includes(tabName)) return;
  await sheetsApi(`/${spreadsheetId}:batchUpdate`, {
    method: 'POST',
    body: { requests: [{ addSheet: { properties: { title: tabName, gridProperties: { frozenRowCount: 1 } } } }] },
    env,
  });
}

function toClubRow(application, tabName) {
  const skillsText = Array.isArray(application.skills)
    ? application.skills.map((s) => (typeof s === 'string' ? s : `${s.name} (${s.level || ''})`)).join(', ')
    : '';

  const projectsText = Array.isArray(application.projects)
    ? application.projects
        .map((p) => {
          const links = [p.githubUrl, p.liveUrl].filter(Boolean).join(' | ');
          return `${p.title || 'Project'}${links ? ` (${links})` : ''}`;
        })
        .join('; ')
    : '';

  const experienceText = [
    application.hackathonExperience ? `Hackathons: ${application.hackathonExperience}` : '',
    application.communityExperience ? `Community: ${application.communityExperience}` : '',
    application.leadershipExperience ? `Leadership: ${application.leadershipExperience}` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  const resumeRef = application.resumeStoragePath || application.resumeFileName || '';

  return [
    application.id,
    application.createdAt || new Date().toISOString(),
    application.status || 'Submitted',
    tabName,
    application.fullName || '',
    application.email || '',
    application.phone || '',
    application.college || '',
    application.degree || '',
    application.branch || '',
    application.currentYear || '',
    application.graduationYear || '',
    application.location || '',
    application.primaryInterest || '',
    Array.isArray(application.clubSpecificInterests) ? application.clubSpecificInterests.join(', ') : '',
    skillsText,
    projectsText,
    experienceText,
    application.reasonForJoining || '',
    application.learningGoals || '',
    application.expectedContributions || '',
    resumeRef,
    application.hoursPerWeek || '',
    application.workModePreference || '',
    application.membershipId || '',
  ];
}

function clubSpreadsheetId(env) {
  const spreadsheetId = (env.GOOGLE_CLUBS_SHEET_ID || '').trim();
  if (!spreadsheetId) throw new Error('GOOGLE_CLUBS_SHEET_ID is not configured.');
  return spreadsheetId;
}

/** Writes applications that all belong to one club to that club's worksheet. */
export async function appendClubApplications(clubId, applications, env = process.env) {
  const spreadsheetId = clubSpreadsheetId(env);
  const worksheet = resolveClubWorksheetName(clubId);
  await ensureWhitelistedClubTab(spreadsheetId, worksheet, env);
  const { duplicates } = await appendMissingRows(
    spreadsheetId,
    applications.map((application) => toClubRow(application, worksheet)),
    { tab: worksheet, headers: CLUBS_SHEET_HEADERS, env }
  );
  return { worksheet, duplicates };
}

export async function syncClubApplicationToSheet(application, env = process.env) {
  const { worksheet, duplicates } = await appendClubApplications(application.clubId, [application], env);
  return { worksheet, duplicate: duplicates.size > 0 };
}

const columnLetter = (header) => String.fromCharCode(65 + CLUBS_SHEET_HEADERS.indexOf(header));

export async function updateClubApplicationSheetStatus(application, env = process.env) {
  const spreadsheetId = clubSpreadsheetId(env);
  const worksheet = resolveClubWorksheetName(application.clubId);
  await ensureWhitelistedClubTab(spreadsheetId, worksheet, env);

  const index = (await readRecordIds(spreadsheetId, worksheet, env)).indexOf(String(application.id).trim());
  if (index === -1) {
    await syncClubApplicationToSheet(application, env);
    return { updated: true, inserted: true, worksheet };
  }

  const rowNumber = index + 2;
  const writeCell = (header, value) =>
    sheetsApi(
      `${valuesPath(spreadsheetId, worksheet, `${columnLetter(header)}${rowNumber}`)}?valueInputOption=USER_ENTERED`,
      { method: 'PUT', body: { values: [[sanitizeSheetCell(value)]] }, env }
    );
  await writeCell('Status', application.status);
  if (application.membershipId) await writeCell('Membership ID', application.membershipId);
  return { updated: true, rowNumber, worksheet };
}
