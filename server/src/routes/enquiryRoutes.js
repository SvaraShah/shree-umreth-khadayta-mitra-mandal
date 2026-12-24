import { Router } from 'express';
import { PERMISSIONS } from '../constants/rbac.js';
import {
  getEnquiries,
  getEnquiry,
  patchEnquiry,
  postPublicEnquiry,
} from '../controllers/enquiryController.js';
import { authenticate, requirePermission } from '../middleware/authMiddleware.js';
import { defaultAuthRateLimiters } from '../middleware/rateLimiters.js';
import { validateRequest } from '../middleware/validate.js';
import {
  enquiryIdParamsSchema,
  listEnquiriesQuerySchema,
  submitEnquirySchema,
  updateEnquirySchema,
} from '../validators/enquiryValidators.js';

export function createEnquiryRoutes(rateLimiters = defaultAuthRateLimiters) {
  const router = Router();

  router.post(
    '/',
    rateLimiters.enquirySubmitLimiter,
    validateRequest({ body: submitEnquirySchema }),
    postPublicEnquiry
  );

  router.get(
    '/',
    authenticate,
    requirePermission(PERMISSIONS.ENQUIRIES_READ),
    validateRequest({ query: listEnquiriesQuerySchema }),
    getEnquiries
  );

  router.get(
    '/:id',
    authenticate,
    requirePermission(PERMISSIONS.ENQUIRIES_READ),
    validateRequest({ params: enquiryIdParamsSchema }),
    getEnquiry
  );

  router.patch(
    '/:id',
    authenticate,
    requirePermission(PERMISSIONS.ENQUIRIES_MANAGE),
    validateRequest({
      params: enquiryIdParamsSchema,
      body: updateEnquirySchema,
    }),
    patchEnquiry
  );

  return router;
}

export default createEnquiryRoutes();
