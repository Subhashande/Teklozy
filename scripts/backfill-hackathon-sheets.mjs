import fs from 'node:fs';
import path from 'node:path';
import { handleRetryHackathonSheetsSync } from '../backend/server/hackathonRegisterHandler.js';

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

async function main() {
  const envPath = path.resolve(process.cwd(), '.env');
  const env = loadDotEnv(envPath);
  const result = await handleRetryHackathonSheetsSync({ authHeader: '', env });
  console.log('Backfill status:', result.statusCode);
  console.log(JSON.stringify(result.body, null, 2));
}

main().catch((err) => {
  console.error('Backfill failed:', err);
  process.exit(1);
});
