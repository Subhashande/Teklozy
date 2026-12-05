import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import {
  syncHackathonRegistrationToSheet,
  syncClubApplicationToSheet,
} from './backend/server/sheetsHandler.js';
import {
  handleHackathonRegistration,
  handleRetryHackathonSheetsSync,
} from './backend/server/hackathonRegisterHandler.js';
import {
  handleClubApplicationSubmit,
  handleClubApplicationStatusUpdate,
  handleRetryClubSheetsSync,
} from './backend/server/clubsApplyHandler.js';
import {
  createRazorpayOrder,
  handleVerifyRazorpayPayment,
} from './backend/server/razorpayHandler.js';

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let rawBody = '';
    req.on('data', (chunk) => {
      rawBody += chunk;
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(rawBody || '{}'));
      } catch (err) {
        reject(err);
      }
    });
  });
}

function teklozyApiMiddleware(serverEnv) {
  return {
    name: 'teklozy-backend-api',
    configureServer(server) {
      server.middlewares.use('/api/create-order', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }
        try {
          const body = await readJsonBody(req);
          const result = await createRazorpayOrder({ body, env: serverEnv });
          res.statusCode = result.statusCode;
          res.end(JSON.stringify(result.body));
        } catch (error) {
          res.statusCode = 500;
          res.end(JSON.stringify({
            ok: false,
            error: error instanceof Error ? error.message : 'Failed to create Razorpay order.',
          }));
        }
      });

      server.middlewares.use('/api/verify-payment', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ ok: false, verified: false, error: 'Method not allowed' }));
          return;
        }
        try {
          const body = await readJsonBody(req);
          const result = await handleVerifyRazorpayPayment({ body, env: serverEnv });
          res.statusCode = result.statusCode;
          res.end(JSON.stringify(result.body));
        } catch (error) {
          res.statusCode = 500;
          res.end(JSON.stringify({
            ok: false,
            verified: false,
            error: error instanceof Error ? error.message : 'Failed to verify Razorpay payment.',
          }));
        }
      });

      server.middlewares.use('/api/hackathon/register', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }
        try {
          const body = await readJsonBody(req);
          const authHeader = req.headers.authorization || '';
          const result = await handleHackathonRegistration({
            body,
            authHeader,
            env: serverEnv,
          });
          res.statusCode = result.statusCode;
          res.end(JSON.stringify(result.body));
        } catch (error) {
          res.statusCode = 500;
          res.end(JSON.stringify({
            ok: false,
            error: error instanceof Error ? error.message : 'Hackathon registration error',
          }));
        }
      });

      server.middlewares.use('/api/hackathon/sync-sheets', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }
        try {
          const authHeader = req.headers.authorization || '';
          const result = await handleRetryHackathonSheetsSync({
            authHeader,
            env: serverEnv,
          });
          res.statusCode = result.statusCode;
          res.end(JSON.stringify(result.body));
        } catch (error) {
          res.statusCode = 500;
          res.end(JSON.stringify({
            ok: false,
            error: error instanceof Error ? error.message : 'Sheets sync error',
          }));
        }
      });

      server.middlewares.use('/api/clubs/apply', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }
        try {
          const body = await readJsonBody(req);
          const authHeader = req.headers.authorization || '';
          const result = await handleClubApplicationSubmit({ body, authHeader, env: serverEnv });
          res.statusCode = result.statusCode;
          res.end(JSON.stringify(result.body));
        } catch (error) {
          res.statusCode = 500;
          res.end(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : 'Club application error' }));
        }
      });

      server.middlewares.use('/api/clubs/status', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method !== 'PATCH' && req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }
        try {
          const body = await readJsonBody(req);
          const authHeader = req.headers.authorization || '';
          const result = await handleClubApplicationStatusUpdate({ body, authHeader, env: serverEnv });
          res.statusCode = result.statusCode;
          res.end(JSON.stringify(result.body));
        } catch (error) {
          res.statusCode = 500;
          res.end(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : 'Status update error' }));
        }
      });

      server.middlewares.use('/api/clubs/sync-sheets', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }
        try {
          const authHeader = req.headers.authorization || '';
          const result = await handleRetryClubSheetsSync({ authHeader, env: serverEnv });
          res.statusCode = result.statusCode;
          res.end(JSON.stringify(result.body));
        } catch (error) {
          res.statusCode = 500;
          res.end(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : 'Club sync error' }));
        }
      });

      server.middlewares.use('/api/sheets/sync', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }
        try {
          const { type, payload } = await readJsonBody(req);
          if (!type || !payload) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: 'Missing type or payload.' }));
            return;
          }
          if (type === 'hackathon') {
            if (!serverEnv.GOOGLE_HACKATHON_SHEET_ID) {
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: false, skipped: true, reason: 'GOOGLE_HACKATHON_SHEET_ID not set in .env' }));
              return;
            }
            const result = await syncHackathonRegistrationToSheet(payload, serverEnv);
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, result }));
            return;
          }
          if (type === 'club') {
            if (!serverEnv.GOOGLE_CLUBS_SHEET_ID) {
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: false, skipped: true, reason: 'GOOGLE_CLUBS_SHEET_ID not set in .env' }));
              return;
            }
            const result = await syncClubApplicationToSheet(payload, serverEnv);
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, result }));
            return;
          }
          res.statusCode = 400;
          res.end(JSON.stringify({ ok: false, error: `Unknown sync type: ${type}` }));
        } catch (error) {
          res.statusCode = 500;
          res.end(JSON.stringify({
            ok: false,
            error: error instanceof Error ? error.message : 'Sheets sync error',
          }));
        }
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const serverEnv = loadEnv(mode, process.cwd(), '');
  return {
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    plugins: [react(), teklozyApiMiddleware(serverEnv)],
    server: {
      port: 5599,
    },
  };
});
