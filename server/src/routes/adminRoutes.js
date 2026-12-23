import { Router } from 'express';
import { initiatePasswordReset } from '../controllers/authController.js';
import { PERMISSIONS } from '../constants/rbac.js';
import { authenticate, requirePermission } from '../middleware/authMiddleware.js';
import { defaultAuthRateLimiters } from '../middleware/rateLimiters.js';
import { validateRequest } from '../middleware/validate.js';
import { adminIdParamsSchema } from '../validators/authValidators.js';

export function createAdminRoutes(rateLimiters = defaultAuthRateLimiters) {
  const router = Router();

  // Milestone 3.1: Super Admin password reset initiation.
  // Remaining /api/admins CRUD endpoints are scheduled for Milestone 3.2.
  router.post(
    '/:id/reset-password',
    authenticate,
    requirePermission(PERMISSIONS.ADMINS_MANAGE),
    validateRequest({ params: adminIdParamsSchema }),
    rateLimiters.adminResetInitiateLimiter,
    initiatePasswordReset
  );

  return router;
}

export default createAdminRoutes();
