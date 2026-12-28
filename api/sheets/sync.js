import { createApiHandler } from '../../backend/server/lib/apiHandler.js';
import { handleManualSheetsSync } from '../../backend/server/manualSheetsSync.js';

export { handleManualSheetsSync };

export default createApiHandler({ name: 'sheets/sync', run: handleManualSheetsSync });
