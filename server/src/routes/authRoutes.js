import { Router } from 'express';
import {
  changePassword,
  getCurrentAdmin,
  login,
  logout,
  refresh,
  resetPassword,
} from '../controllers/authController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { verifyCsrfProtection } from '../middleware/csrfMiddleware.js';
import { defaultAuthRateLimiters } from '../middleware/rateLimiters.js';
import { validateRequest } from '../middleware/validate.js';
import {
  changePasswordSchema,
  loginSchema,
  resetPasswordSchema,
} from '../validators/authValidators.js';

export function createAuthRoutes(rateLimiters = defaultAuthRateLimiters) {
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
    verifyCsrfProtection,
    refresh
  );

  router.post('/logout', verifyCsrfProtection, logout);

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

  return router;
}

export default createAuthRoutes();
