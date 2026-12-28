import { createApiHandler } from '../../backend/server/lib/apiHandler.js';
import { handleHackathonRegistration } from '../../backend/server/hackathonRegisterHandler.js';

export default createApiHandler({
  name: 'hackathon/register',
  methods: ['POST'],
  run: handleHackathonRegistration,
});
