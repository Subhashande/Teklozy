import { createApiHandler } from '../../backend/server/lib/apiHandler.js';
import { handleClubApplicationSubmit } from '../../backend/server/clubsApplyHandler.js';

export default createApiHandler({
  name: 'clubs/apply',
  methods: ['POST'],
  run: handleClubApplicationSubmit,
});
