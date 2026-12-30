import { createApiHandler } from '../../backend/server/lib/apiHandler.js';
import { handleRetryHackathonSheetsSync } from '../../backend/server/hackathonRegisterHandler.js';

export default createApiHandler({
  name: 'hackathon/sync-sheets',
  methods: ['POST'],
  run: handleRetryHackathonSheetsSync,
});
