import { Router } from 'express';
import { initiatePasswordReset } from '../controllers/authController.js';
import { PERMISSIONS } from '../constants/rbac.js';
import { authenticate, requirePermission } from '../middleware/authMiddleware.js';

const router = Router();

// Milestone 3.1: Super Admin password reset initiation.
// Remaining /api/admins CRUD endpoints are scheduled for Milestone 3.2.
router.post(
  '/:id/reset-password',
  authenticate,
  requirePermission(PERMISSIONS.ADMINS_MANAGE),
  initiatePasswordReset
);

export default router;
