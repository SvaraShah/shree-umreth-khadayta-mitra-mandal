import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

function createRateLimitHandler(message) {
  return (_req, res) => {
    res.status(429).json({
      success: false,
      message,
    });
  };
}

export function createAuthRateLimiters() {
  const loginIpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    handler: createRateLimitHandler(
      'Too many login attempts from this IP. Please try again after 15 minutes.'
    ),
  });

  const loginAccountLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    skipSuccessfulRequests: true,
    keyGenerator: (req) => {
      const ipKey = ipKeyGenerator(req.ip || '0.0.0.0');
      const email =
        typeof req.body?.email === 'string'
          ? req.body.email.trim().toLowerCase()
          : 'unknown';
      return `${ipKey}:${email}`;
    },
    handler: createRateLimitHandler(
      'Too many failed login attempts for this account. Please try again after 15 minutes.'
    ),
  });

  const refreshLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    handler: createRateLimitHandler(
      'Too many session refresh requests. Please try again later.'
    ),
  });

  const passwordResetLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    handler: createRateLimitHandler(
      'Too many password reset attempts. Please try again after 15 minutes.'
    ),
  });

  const setupPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    handler: createRateLimitHandler(
      'Too many password setup attempts. Please try again after 15 minutes.'
    ),
  });

  const adminResetInitiateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    keyGenerator: (req) => {
      const ipKey = ipKeyGenerator(req.ip || '0.0.0.0');
      const targetId = String(req.params?.id || 'unknown').toLowerCase();
      return `${ipKey}:${targetId}`;
    },
    handler: createRateLimitHandler(
      'Too many password reset initiations for this administrator. Please try again after 15 minutes.'
    ),
  });

  const adminCreateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    handler: createRateLimitHandler(
      'Too many administrator creation requests from this IP. Please try again after 15 minutes.'
    ),
  });

  const adminSetupResendLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    keyGenerator: (req) => {
      const ipKey = ipKeyGenerator(req.ip || '0.0.0.0');
      const targetId = String(req.params?.id || 'unknown').toLowerCase();
      return `${ipKey}:${targetId}`;
    },
    handler: createRateLimitHandler(
      'Too many onboarding resend attempts for this administrator. Please try again after 15 minutes.'
    ),
  });

  const enquirySubmitLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    handler: createRateLimitHandler(
      'Too many contact enquiries submitted from this IP. Please try again after an hour.'
    ),
  });

  return {
    loginIpLimiter,
    loginAccountLimiter,
    refreshLimiter,
    passwordResetLimiter,
    setupPasswordLimiter,
    adminResetInitiateLimiter,
    adminCreateLimiter,
    adminSetupResendLimiter,
    enquirySubmitLimiter,
  };
}

export const defaultAuthRateLimiters = createAuthRateLimiters();
