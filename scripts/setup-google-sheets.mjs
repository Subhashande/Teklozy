import fs from 'node:fs';
import path from 'node:path';
import {
  createGoogleSpreadsheet,
  HACKATHON_SHEET_HEADERS,
  CLUBS_SHEET_HEADERS,
} from '../backend/server/sheetsHandler.js';

function loadDotEnv(envPath) {
  const raw = fs.readFileSync(envPath, 'utf8');
  const env = { ...process.env };
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

function upsertEnvValue(envPath, key, value) {
  let content = fs.readFileSync(envPath, 'utf8');
  const regex = new RegExp(`^${key}=.*$`, 'm');
  if (regex.test(content)) {
    content = content.replace(regex, `${key}=${value}`);
  } else {
    content += `\n${key}=${value}\n`;
  }
  fs.writeFileSync(envPath, content, 'utf8');
}

async function main() {
  const envPath = path.resolve(process.cwd(), '.env');
  const env = loadDotEnv(envPath);

  let hackathonId = (env.GOOGLE_HACKATHON_SHEET_ID || '').trim();
  let clubsId = (env.GOOGLE_CLUBS_SHEET_ID || '').trim();

  if (!hackathonId) {
    const created = await createGoogleSpreadsheet(
      'Teklozy Hackathon 2026 — Registrations',
      HACKATHON_SHEET_HEADERS,
      'Registrations',
      env
    );
    hackathonId = created.spreadsheetId;
    upsertEnvValue(envPath, 'GOOGLE_HACKATHON_SHEET_ID', hackathonId);
    console.log('Created Hackathon Sheet:', created.spreadsheetUrl);
  } else {
    console.log('Hackathon Sheet already configured:', hackathonId);
  }

  if (!clubsId) {
    const created = await createGoogleSpreadsheet(
      'Teklozy Clubs — Registrations',
      CLUBS_SHEET_HEADERS,
      'Registrations',
      env
    );
    clubsId = created.spreadsheetId;
    upsertEnvValue(envPath, 'GOOGLE_CLUBS_SHEET_ID', clubsId);
    console.log('Created Clubs Sheet:', created.spreadsheetUrl);
  } else {
    console.log('Clubs Sheet already configured:', clubsId);
  }
}

main().catch((err) => {
  console.error('Setup failed:', err);
  process.exit(1);
});
