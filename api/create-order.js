import { createApiHandler } from '../backend/server/lib/apiHandler.js';
import { createRazorpayOrder } from '../backend/server/razorpayHandler.js';

export default createApiHandler({
  name: 'create-order',
  methods: ['POST'],
  run: createRazorpayOrder,
});
