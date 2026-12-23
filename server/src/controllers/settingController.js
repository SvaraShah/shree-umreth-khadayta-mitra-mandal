import {
  getAdminSettings,
  getPublicSettings,
  updateSiteSettings,
} from '../services/settingService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getPublicSiteSettings = asyncHandler(async (_req, res) => {
  const settings = await getPublicSettings();

  res.status(200).json({
    success: true,
    data: {
      settings,
    },
  });
});

export const getSiteSettings = asyncHandler(async (_req, res) => {
  const settings = await getAdminSettings();

  res.status(200).json({
    success: true,
    data: {
      settings,
    },
  });
});

export const patchSiteSettings = asyncHandler(async (req, res) => {
  const settings = await updateSiteSettings({
    updates: req.body,
    actorAdmin: req.admin,
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Website settings updated successfully.',
    data: {
      settings,
    },
  });
});
