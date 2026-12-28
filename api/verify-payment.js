import { createApiHandler } from '../backend/server/lib/apiHandler.js';
import { handleVerifyRazorpayPayment } from '../backend/server/razorpayHandler.js';

export default createApiHandler({
  name: 'verify-payment',
  methods: ['POST'],
  run: handleVerifyRazorpayPayment,
});
