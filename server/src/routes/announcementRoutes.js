import { Router } from 'express';
import { PERMISSIONS } from '../constants/rbac.js';
import {
  createAnnouncementHandler,
  deleteAnnouncementHandler,
  getPublicAnnouncementBySlugHandler,
  getPublicAnnouncementsHandler,
  listAdminAnnouncementsHandler,
  updateAnnouncementHandler,
} from '../controllers/eventsAnnouncementsController.js';
import { authenticate, requirePermission } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validate.js';
import {
  contentIdParamSchema,
  createAnnouncementSchema,
  slugParamSchema,
  updateAnnouncementSchema,
} from '../validators/communityContentValidators.js';

const router = Router();

router.get('/public', getPublicAnnouncementsHandler);
router.get(
  '/public/:slug',
  validateRequest({ params: slugParamSchema }),
  getPublicAnnouncementBySlugHandler
);

router.get(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.ANNOUNCEMENTS_MANAGE),
  listAdminAnnouncementsHandler
);
router.post(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.ANNOUNCEMENTS_MANAGE),
  validateRequest({ body: createAnnouncementSchema }),
  createAnnouncementHandler
);
router.patch(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.ANNOUNCEMENTS_MANAGE),
  validateRequest({
    params: contentIdParamSchema,
    body: updateAnnouncementSchema,
  }),
  updateAnnouncementHandler
);
router.delete(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.ANNOUNCEMENTS_MANAGE),
  validateRequest({ params: contentIdParamSchema }),
  deleteAnnouncementHandler
);

export default router;
