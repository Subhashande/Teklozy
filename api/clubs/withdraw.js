import { createApiHandler } from '../../backend/server/lib/apiHandler.js';
import { handleWithdrawClubApplication } from '../../backend/server/clubsApplyHandler.js';

export default createApiHandler({
  name: 'clubs/withdraw',
  methods: ['POST'],
  run: handleWithdrawClubApplication,
});
