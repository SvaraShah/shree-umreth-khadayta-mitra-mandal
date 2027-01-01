import { Router } from 'express';
import { PERMISSIONS } from '../constants/rbac.js';
import {
  deleteMediaHandler,
  listMediaHandler,
  replaceMediaHandler,
  updateMediaHandler,
  uploadBulkMediaHandler,
  uploadSingleMediaHandler,
} from '../controllers/mediaController.js';
import { authenticate, requirePermission } from '../middleware/authMiddleware.js';
import {
  createBulkImageUpload,
  createSingleImageUpload,
} from '../middleware/uploadMiddleware.js';
import { validateRequest } from '../middleware/validate.js';
import {
  listMediaQuerySchema,
  mediaIdParamSchema,
  updateMediaMetadataSchema,
  uploadMediaBodySchema,
} from '../validators/mediaValidators.js';

const router = Router();

router.get(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.MEDIA_READ),
  validateRequest({ query: listMediaQuerySchema }),
  listMediaHandler
);

router.post(
  '/upload',
  authenticate,
  requirePermission(PERMISSIONS.MEDIA_MANAGE),
  createSingleImageUpload('file'),
  validateRequest({ body: uploadMediaBodySchema }),
  uploadSingleMediaHandler
);

router.post(
  '/upload-bulk',
  authenticate,
  requirePermission(PERMISSIONS.MEDIA_MANAGE),
  createBulkImageUpload('files'),
  validateRequest({ body: uploadMediaBodySchema }),
  uploadBulkMediaHandler
);

router.patch(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.MEDIA_MANAGE),
  validateRequest({ params: mediaIdParamSchema, body: updateMediaMetadataSchema }),
  updateMediaHandler
);

router.post(
  '/:id/replace',
  authenticate,
  requirePermission(PERMISSIONS.MEDIA_MANAGE),
  validateRequest({ params: mediaIdParamSchema }),
  createSingleImageUpload('file'),
  replaceMediaHandler
);

router.delete(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.MEDIA_MANAGE),
  validateRequest({ params: mediaIdParamSchema }),
  deleteMediaHandler
);

export default router;
