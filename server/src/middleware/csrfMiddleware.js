import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

function extractRequestOrigin(req) {
  const originHeader = req.get('origin');
  if (originHeader) {
    return originHeader.trim();
  }

  const refererHeader = req.get('referer');
  if (refererHeader) {
    try {
      return new URL(refererHeader).origin;
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Enforces CSRF protection for cookie-authenticated endpoints (/refresh, /logout)
 * using a required custom header plus strict Origin/Referer validation.
 */
export function verifyCsrfProtection(req, _res, next) {
  const csrfHeader = req.get('x-requested-with');
  if (csrfHeader !== 'XMLHttpRequest') {
    return next(new ApiError(403, 'CSRF validation failed: missing protection header.'));
  }

  const requestOrigin = extractRequestOrigin(req);

  if (requestOrigin && !env.clientOrigins.includes(requestOrigin)) {
    return next(new ApiError(403, 'CSRF validation failed: origin not allowed.'));
  }

  if (env.isProduction && !requestOrigin) {
    return next(new ApiError(403, 'CSRF validation failed: origin header required.'));
  }

  return next();
}
