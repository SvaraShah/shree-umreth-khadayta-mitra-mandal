import { Router } from 'express';
import { PERMISSIONS } from '../constants/rbac.js';
import {
  getPublicSiteSettings,
  getSiteSettings,
  patchSiteSettings,
} from '../controllers/settingController.js';
import { authenticate, requirePermission } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validate.js';
import { updateSettingsSchema } from '../validators/settingValidators.js';

const router = Router();

router.get('/public', getPublicSiteSettings);

router.get(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.SETTINGS_READ),
  getSiteSettings
);

router.patch(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validateRequest({ body: updateSettingsSchema }),
  patchSiteSettings
);

export default router;
