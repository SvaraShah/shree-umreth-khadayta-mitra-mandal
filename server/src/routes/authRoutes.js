import { Router } from 'express';
import {
  changePassword,
  getCurrentAdmin,
  login,
  logout,
  refresh,
  resetPassword,
  setupPassword,
} from '../controllers/authController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { createCsrfMiddleware } from '../middleware/csrfMiddleware.js';
import { defaultAuthRateLimiters } from '../middleware/rateLimiters.js';
import { validateRequest } from '../middleware/validate.js';
import {
  changePasswordSchema,
  loginSchema,
  resetPasswordSchema,
  setupPasswordSchema,
} from '../validators/authValidators.js';

export function createAuthRoutes(
  rateLimiters = defaultAuthRateLimiters,
  csrfMiddleware = createCsrfMiddleware()
) {
  const router = Router();

  router.post(
    '/login',
    rateLimiters.loginIpLimiter,
    rateLimiters.loginAccountLimiter,
    validateRequest({ body: loginSchema }),
    login
  );

  router.post(
    '/refresh',
    rateLimiters.refreshLimiter,
    csrfMiddleware,
    refresh
  );

  router.post('/logout', csrfMiddleware, logout);

  router.get('/me', authenticate, getCurrentAdmin);

  router.patch(
    '/change-password',
    authenticate,
    validateRequest({ body: changePasswordSchema }),
    changePassword
  );

  router.post(
    '/reset-password',
    rateLimiters.passwordResetLimiter,
    validateRequest({ body: resetPasswordSchema }),
    resetPassword
  );

  router.post(
    '/setup-password',
    rateLimiters.setupPasswordLimiter,
    validateRequest({ body: setupPasswordSchema }),
    setupPassword
  );

  return router;
}

export default createAuthRoutes();
