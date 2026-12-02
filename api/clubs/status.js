import { handleClubApplicationStatusUpdate } from '../../backend/server/clubsApplyHandler.js';

export default async function handler(req, res) {
  if (req.method !== 'PATCH' && req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
    const result = await handleClubApplicationStatusUpdate({ body, authHeader, env: process.env });
    return res.status(result.statusCode).json(result.body);
  } catch (error) {
    return res.status(500).json({
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to update club application status.',
    });
  }
}
