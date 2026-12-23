import {
  createAdminWithOnboarding,
  listAdmins,
  resendAdminOnboardingSetup,
  updateAdmin,
} from '../services/adminService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getAdmins = asyncHandler(async (req, res) => {
  const result = await listAdmins(req.validated.query);

  res.status(200).json({
    success: true,
    data: {
      admins: result.admins,
    },
    meta: {
      pagination: result.pagination,
    },
  });
});

export const createAdmin = asyncHandler(async (req, res) => {
  const admin = await createAdminWithOnboarding({
    fullName: req.body.fullName,
    email: req.body.email,
    role: req.body.role,
    actorAdmin: req.admin,
    ipAddress: req.ip,
  });

  res.status(201).json({
    success: true,
    message: 'Administrator created. Onboarding setup instructions sent via email.',
    data: {
      admin,
    },
  });
});

export const patchAdmin = asyncHandler(async (req, res) => {
  const admin = await updateAdmin({
    targetAdminId: req.params.id,
    updates: req.body,
    actorAdmin: req.admin,
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Administrator updated successfully.',
    data: {
      admin,
    },
  });
});

export const resendAdminSetup = asyncHandler(async (req, res) => {
  const admin = await resendAdminOnboardingSetup({
    targetAdminId: req.params.id,
    actorAdmin: req.admin,
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Onboarding setup instructions resent via email.',
    data: {
      admin,
    },
  });
});
