import { Router } from 'express';
import { PERMISSIONS } from '../constants/rbac.js';
import {
  createPersonHandler,
  createPresidentTenureHandler,
  deletePersonHandler,
  deletePresidentTenureHandler,
  getPublicPresidentsHandler,
  listAdminPresidentTenuresHandler,
  listPersonsHandler,
  updatePersonHandler,
  updatePresidentTenureHandler,
} from '../controllers/leadershipController.js';
import { authenticate, requirePermission } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createPersonSchema,
  createPresidentTenureSchema,
  idParamSchema,
  updatePersonSchema,
  updatePresidentTenureSchema,
} from '../validators/leadershipValidators.js';

const router = Router();

router.get('/public', getPublicPresidentsHandler);

// Shared Person profiles (accessible to Presidents or Committee managers)
router.get(
  '/persons',
  authenticate,
  requirePermission(PERMISSIONS.PRESIDENTS_MANAGE, PERMISSIONS.COMMITTEE_MANAGE),
  listPersonsHandler
);
router.post(
  '/persons',
  authenticate,
  requirePermission(PERMISSIONS.PRESIDENTS_MANAGE, PERMISSIONS.COMMITTEE_MANAGE),
  validateRequest({ body: createPersonSchema }),
  createPersonHandler
);
router.patch(
  '/persons/:id',
  authenticate,
  requirePermission(PERMISSIONS.PRESIDENTS_MANAGE, PERMISSIONS.COMMITTEE_MANAGE),
  validateRequest({ params: idParamSchema, body: updatePersonSchema }),
  updatePersonHandler
);
router.delete(
  '/persons/:id',
  authenticate,
  requirePermission(PERMISSIONS.PRESIDENTS_MANAGE, PERMISSIONS.COMMITTEE_MANAGE),
  validateRequest({ params: idParamSchema }),
  deletePersonHandler
);

// President Tenures
router.get(
  '/tenures',
  authenticate,
  requirePermission(PERMISSIONS.PRESIDENTS_MANAGE),
  listAdminPresidentTenuresHandler
);
router.post(
  '/tenures',
  authenticate,
  requirePermission(PERMISSIONS.PRESIDENTS_MANAGE),
  validateRequest({ body: createPresidentTenureSchema }),
  createPresidentTenureHandler
);
router.patch(
  '/tenures/:id',
  authenticate,
  requirePermission(PERMISSIONS.PRESIDENTS_MANAGE),
  validateRequest({ params: idParamSchema, body: updatePresidentTenureSchema }),
  updatePresidentTenureHandler
);
router.delete(
  '/tenures/:id',
  authenticate,
  requirePermission(PERMISSIONS.PRESIDENTS_MANAGE),
  validateRequest({ params: idParamSchema }),
  deletePresidentTenureHandler
);

export default router;
