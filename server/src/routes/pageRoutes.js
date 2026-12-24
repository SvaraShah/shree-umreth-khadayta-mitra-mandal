import { Router } from 'express';
import { PERMISSIONS } from '../constants/rbac.js';
import {
  deletePage,
  getPage,
  getPages,
  getPublicPage,
  patchPage,
  postPage,
} from '../controllers/pageController.js';
import { authenticate, requirePermission } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createPageSchema,
  listPagesQuerySchema,
  pageIdParamsSchema,
  pageSlugParamsSchema,
  updatePageSchema,
} from '../validators/pageValidators.js';

const router = Router();

// Register public literal route before :id routes to prevent parameter shadowing.
router.get(
  '/public/:slug',
  validateRequest({ params: pageSlugParamsSchema }),
  getPublicPage
);

router.get(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.PAGES_READ),
  validateRequest({ query: listPagesQuerySchema }),
  getPages
);

router.get(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.PAGES_READ),
  validateRequest({ params: pageIdParamsSchema }),
  getPage
);

router.post(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.PAGES_MANAGE),
  validateRequest({ body: createPageSchema }),
  postPage
);

router.patch(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.PAGES_MANAGE),
  validateRequest({
    params: pageIdParamsSchema,
    body: updatePageSchema,
  }),
  patchPage
);

router.delete(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.PAGES_MANAGE),
  validateRequest({ params: pageIdParamsSchema }),
  deletePage
);

export default router;
