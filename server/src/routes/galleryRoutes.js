import { Router } from 'express';
import { PERMISSIONS } from '../constants/rbac.js';
import {
  addAlbumImagesHandler,
  createAlbumHandler,
  deleteAlbumHandler,
  deleteGalleryImageHandler,
  getPublicGalleryHandler,
  listAdminAlbumsHandler,
  listAlbumImagesHandler,
  updateAlbumHandler,
  updateGalleryImageHandler,
} from '../controllers/galleryController.js';
import { authenticate, requirePermission } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validate.js';
import {
  addAlbumImagesSchema,
  contentIdParamSchema,
  createAlbumSchema,
  updateAlbumSchema,
  updateGalleryImageSchema,
} from '../validators/communityContentValidators.js';

const router = Router();

router.get('/public', getPublicGalleryHandler);

router.get(
  '/albums',
  authenticate,
  requirePermission(PERMISSIONS.GALLERY_MANAGE),
  listAdminAlbumsHandler
);
router.post(
  '/albums',
  authenticate,
  requirePermission(PERMISSIONS.GALLERY_MANAGE),
  validateRequest({ body: createAlbumSchema }),
  createAlbumHandler
);
router.patch(
  '/albums/:id',
  authenticate,
  requirePermission(PERMISSIONS.GALLERY_MANAGE),
  validateRequest({ params: contentIdParamSchema, body: updateAlbumSchema }),
  updateAlbumHandler
);
router.delete(
  '/albums/:id',
  authenticate,
  requirePermission(PERMISSIONS.GALLERY_MANAGE),
  validateRequest({ params: contentIdParamSchema }),
  deleteAlbumHandler
);

router.get(
  '/albums/:id/images',
  authenticate,
  requirePermission(PERMISSIONS.GALLERY_MANAGE),
  validateRequest({ params: contentIdParamSchema }),
  listAlbumImagesHandler
);
router.post(
  '/albums/:id/images',
  authenticate,
  requirePermission(PERMISSIONS.GALLERY_MANAGE),
  validateRequest({ params: contentIdParamSchema, body: addAlbumImagesSchema }),
  addAlbumImagesHandler
);
router.patch(
  '/images/:id',
  authenticate,
  requirePermission(PERMISSIONS.GALLERY_MANAGE),
  validateRequest({
    params: contentIdParamSchema,
    body: updateGalleryImageSchema,
  }),
  updateGalleryImageHandler
);
router.delete(
  '/images/:id',
  authenticate,
  requirePermission(PERMISSIONS.GALLERY_MANAGE),
  validateRequest({ params: contentIdParamSchema }),
  deleteGalleryImageHandler
);

export default router;
