import { Router } from 'express';
import activityLogRoutes from './activityLogRoutes.js';
import { createAdminRoutes } from './adminRoutes.js';
import announcementRoutes from './announcementRoutes.js';
import { createAuthRoutes } from './authRoutes.js';
import committeeRoutes from './committeeRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import { createEnquiryRoutes } from './enquiryRoutes.js';
import eventRoutes from './eventRoutes.js';
import galleryRoutes from './galleryRoutes.js';
import healthRoutes from './healthRoutes.js';
import mediaRoutes from './mediaRoutes.js';
import pageRoutes from './pageRoutes.js';
import presidentRoutes from './presidentRoutes.js';
import roleRoutes from './roleRoutes.js';
import settingRoutes from './settingRoutes.js';
import { createCsrfMiddleware } from '../middleware/csrfMiddleware.js';
import { defaultAuthRateLimiters } from '../middleware/rateLimiters.js';

export function createApiRoutes(
  authRateLimiters = defaultAuthRateLimiters,
  csrfMiddleware = createCsrfMiddleware()
) {
  const router = Router();

  router.use('/health', healthRoutes);
  router.use('/auth', createAuthRoutes(authRateLimiters, csrfMiddleware));
  router.use('/admins', createAdminRoutes(authRateLimiters));
  router.use('/roles', roleRoutes);
  router.use('/activity-logs', activityLogRoutes);
  router.use('/dashboard', dashboardRoutes);
  router.use('/enquiries', createEnquiryRoutes(authRateLimiters));
  router.use('/pages', pageRoutes);
  router.use('/media', mediaRoutes);
  router.use('/presidents', presidentRoutes);
  router.use('/committee', committeeRoutes);
  router.use('/gallery', galleryRoutes);
  router.use('/events', eventRoutes);
  router.use('/announcements', announcementRoutes);
  router.use('/settings', settingRoutes);

  return router;
}

export default createApiRoutes();
