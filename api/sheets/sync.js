import {
  syncHackathonRegistrationToSheet,
  syncClubApplicationToSheet,
} from '../../backend/server/sheetsHandler.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const { type, payload } = body;

    if (!type || !payload) {
      return res.status(400).json({ ok: false, error: 'Missing type or payload.' });
    }

    if (type === 'hackathon') {
      if (!process.env.GOOGLE_HACKATHON_SHEET_ID) {
        return res.status(200).json({
          ok: false,
          skipped: true,
          reason: 'GOOGLE_HACKATHON_SHEET_ID is not configured yet.',
        });
      }
      const result = await syncHackathonRegistrationToSheet(payload, process.env);
      return res.status(200).json({ ok: true, result });
    }

    if (type === 'club') {
      if (!process.env.GOOGLE_CLUBS_SHEET_ID) {
        return res.status(200).json({
          ok: false,
          skipped: true,
          reason: 'GOOGLE_CLUBS_SHEET_ID is not configured yet.',
        });
      }
      const result = await syncClubApplicationToSheet(payload, process.env);
      return res.status(200).json({ ok: true, result });
    }

    return res.status(400).json({ ok: false, error: `Unsupported sync type: ${type}` });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Google Sheets sync failed.';
    return res.status(500).json({ ok: false, error: message });
  }
}
