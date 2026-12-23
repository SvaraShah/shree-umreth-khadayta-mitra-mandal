import { Router } from 'express';
import {
  createAdmin,
  getAdmins,
  patchAdmin,
  resendAdminSetup,
} from '../controllers/adminController.js';
import { initiatePasswordReset } from '../controllers/authController.js';
import { PERMISSIONS } from '../constants/rbac.js';
import { authenticate, requirePermission } from '../middleware/authMiddleware.js';
import { defaultAuthRateLimiters } from '../middleware/rateLimiters.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createAdminSchema,
  listAdminsQuerySchema,
  updateAdminSchema,
} from '../validators/adminManagementValidators.js';
import { adminIdParamsSchema } from '../validators/authValidators.js';

export function createAdminRoutes(rateLimiters = defaultAuthRateLimiters) {
  const router = Router();

  router.use(authenticate, requirePermission(PERMISSIONS.ADMINS_MANAGE));

  router.get(
    '/',
    validateRequest({ query: listAdminsQuerySchema }),
    getAdmins
  );

  router.post(
    '/',
    rateLimiters.adminCreateLimiter,
    validateRequest({ body: createAdminSchema }),
    createAdmin
  );

  router.patch(
    '/:id',
    validateRequest({
      params: adminIdParamsSchema,
      body: updateAdminSchema,
    }),
    patchAdmin
  );

  router.post(
    '/:id/resend-setup',
    validateRequest({ params: adminIdParamsSchema }),
    rateLimiters.adminSetupResendLimiter,
    resendAdminSetup
  );

  router.post(
    '/:id/reset-password',
    validateRequest({ params: adminIdParamsSchema }),
    rateLimiters.adminResetInitiateLimiter,
    initiatePasswordReset
  );

  return router;
}

export default createAdminRoutes();
