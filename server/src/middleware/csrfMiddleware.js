import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Creates CSRF protection middleware for cookie-authenticated endpoints
 * (/refresh, /logout) requiring XMLHttpRequest and strict Origin/Referer validation.
 */
export function createCsrfMiddleware(envConfig = env) {
  return function verifyCsrfProtection(req, _res, next) {
    const csrfHeader = req.get('x-requested-with');
    if (csrfHeader !== 'XMLHttpRequest') {
      return next(
        new ApiError(403, 'CSRF validation failed: missing protection header.')
      );
    }

    const originHeader = req.get('origin');
    if (originHeader !== undefined) {
      const normalizedOrigin = originHeader.trim();
      if (!envConfig.clientOrigins.includes(normalizedOrigin)) {
        return next(
          new ApiError(403, 'CSRF validation failed: origin not allowed.')
        );
      }
      return next();
    }

    const refererHeader = req.get('referer');
    if (refererHeader !== undefined) {
      let parsedReferer;
      try {
        parsedReferer = new URL(refererHeader);
      } catch {
        return next(
          new ApiError(403, 'CSRF validation failed: malformed referer.')
        );
      }

      if (
        (parsedReferer.protocol !== 'http:' &&
          parsedReferer.protocol !== 'https:') ||
        parsedReferer.origin === 'null'
      ) {
        return next(
          new ApiError(403, 'CSRF validation failed: malformed referer.')
        );
      }

      if (!envConfig.clientOrigins.includes(parsedReferer.origin)) {
        return next(
          new ApiError(
            403,
            'CSRF validation failed: referer origin not allowed.'
          )
        );
      }
      return next();
    }

    if (envConfig.isProduction) {
      return next(
        new ApiError(
          403,
          'CSRF validation failed: origin or referer header required.'
        )
      );
    }

    return next();
  };
}

export const verifyCsrfProtection = createCsrfMiddleware();
