import { Router } from 'express';
import { getDashboard } from '../controllers/dashboardController.js';
import { PERMISSIONS } from '../constants/rbac.js';
import { authenticate, requirePermission } from '../middleware/authMiddleware.js';

const router = Router();

router.get(
  '/summary',
  authenticate,
  requirePermission(PERMISSIONS.DASHBOARD_VIEW),
  getDashboard
);

export default router;
