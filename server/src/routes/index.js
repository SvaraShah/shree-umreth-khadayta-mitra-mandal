import { Router } from 'express';
import { createAdminRoutes } from './adminRoutes.js';
import { createAuthRoutes } from './authRoutes.js';
import healthRoutes from './healthRoutes.js';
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

  return router;
}

export default createApiRoutes();
