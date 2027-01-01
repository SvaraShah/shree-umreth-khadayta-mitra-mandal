import { Router } from 'express';
import { PERMISSIONS } from '../constants/rbac.js';
import {
  createEventHandler,
  deleteEventHandler,
  getPublicEventBySlugHandler,
  getPublicEventsHandler,
  listAdminEventsHandler,
  updateEventHandler,
} from '../controllers/eventsAnnouncementsController.js';
import { authenticate, requirePermission } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validate.js';
import {
  contentIdParamSchema,
  createEventSchema,
  slugParamSchema,
  updateEventSchema,
} from '../validators/communityContentValidators.js';

const router = Router();

router.get('/public', getPublicEventsHandler);
router.get(
  '/public/:slug',
  validateRequest({ params: slugParamSchema }),
  getPublicEventBySlugHandler
);

router.get(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.EVENTS_MANAGE),
  listAdminEventsHandler
);
router.post(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.EVENTS_MANAGE),
  validateRequest({ body: createEventSchema }),
  createEventHandler
);
router.patch(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.EVENTS_MANAGE),
  validateRequest({ params: contentIdParamSchema, body: updateEventSchema }),
  updateEventHandler
);
router.delete(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.EVENTS_MANAGE),
  validateRequest({ params: contentIdParamSchema }),
  deleteEventHandler
);

export default router;
