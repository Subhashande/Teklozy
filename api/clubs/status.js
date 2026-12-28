import { createApiHandler } from '../../backend/server/lib/apiHandler.js';
import { handleClubApplicationStatusUpdate } from '../../backend/server/clubsApplyHandler.js';

export default createApiHandler({
  name: 'clubs/status',
  methods: ['PATCH', 'POST'],
  run: handleClubApplicationStatusUpdate,
});
