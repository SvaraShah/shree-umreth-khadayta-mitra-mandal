import { Router } from 'express';
import activityLogRoutes from './activityLogRoutes.js';
import { createAdminRoutes } from './adminRoutes.js';
import { createAuthRoutes } from './authRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import { createEnquiryRoutes } from './enquiryRoutes.js';
import healthRoutes from './healthRoutes.js';
import pageRoutes from './pageRoutes.js';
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
  router.use('/settings', settingRoutes);

  return router;
}

export default createApiRoutes();
