import { Router } from 'express';
import { getActivityLogs } from '../controllers/activityLogController.js';
import { PERMISSIONS } from '../constants/rbac.js';
import { authenticate, requirePermission } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validate.js';
import { listActivityLogsQuerySchema } from '../validators/adminManagementValidators.js';

const router = Router();

router.get(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.ACTIVITY_READ),
  validateRequest({ query: listActivityLogsQuerySchema }),
  getActivityLogs
);

export default router;
