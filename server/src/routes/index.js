import { Router } from 'express';
import adminRoutes from './adminRoutes.js';
import { createAuthRoutes } from './authRoutes.js';
import healthRoutes from './healthRoutes.js';
import { defaultAuthRateLimiters } from '../middleware/rateLimiters.js';

export function createApiRoutes(authRateLimiters = defaultAuthRateLimiters) {
  const router = Router();

  router.use('/health', healthRoutes);
  router.use('/auth', createAuthRoutes(authRateLimiters));
  router.use('/admins', adminRoutes);

  return router;
}

export default createApiRoutes();
