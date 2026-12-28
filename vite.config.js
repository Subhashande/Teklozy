import process from 'node:process';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const API_ROUTES = [
  'create-order',
  'verify-payment',
  'clubs/apply',
  'clubs/status',
  'clubs/sync-sheets',
  'clubs/withdraw',
  'hackathon/register',
  'hackathon/sync-sheets',
  'sheets/sync',
];

/** Serves the same functions as Vercel does, so local development behaves like production. */
function teklozyApi(serverEnv) {
  return {
    name: 'teklozy-backend-api',
    apply: 'serve',
    async configureServer(server) {
      for (const route of API_ROUTES) {
        const { default: handler } = await import(new URL(`./api/${route}.js`, import.meta.url).href);
        server.middlewares.use(`/api/${route}`, (req, res) => handler(req, res, serverEnv));
      }

      const { handleRazorpayWebhook } = await import(
        new URL('./backend/server/razorpayWebhookHandler.js', import.meta.url).href
      );
      server.middlewares.use('/api/razorpay-webhook', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        try {
          if (req.method !== 'POST') {
            res.statusCode = 405;
            return res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          }
          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          const result = await handleRazorpayWebhook({
            rawBody: Buffer.concat(chunks).toString('utf8'),
            signature: req.headers['x-razorpay-signature'] || '',
            env: serverEnv,
          });
          res.statusCode = result.statusCode;
          return res.end(JSON.stringify(result.body));
        } catch (error) {
          console.error('[Razorpay Webhook Error]', error);
          res.statusCode = 500;
          return res.end(JSON.stringify({ ok: false, error: 'Webhook processing failed.' }));
        }
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  plugins: [react(), teklozyApi(loadEnv(mode, process.cwd(), ''))],
  server: { port: 5599 },
}));
