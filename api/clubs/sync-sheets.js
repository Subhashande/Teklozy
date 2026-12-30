import { createApiHandler } from '../../backend/server/lib/apiHandler.js';
import { handleRetryClubSheetsSync } from '../../backend/server/clubsApplyHandler.js';

export default createApiHandler({
  name: 'clubs/sync-sheets',
  methods: ['POST'],
  run: handleRetryClubSheetsSync,
});
