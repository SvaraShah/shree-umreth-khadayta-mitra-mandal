import { Router } from 'express';
import { getRoles } from '../controllers/roleController.js';
import { PERMISSIONS } from '../constants/rbac.js';
import { authenticate, requirePermission } from '../middleware/authMiddleware.js';

const router = Router();

router.get(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.ROLES_READ),
  getRoles
);

export default router;
