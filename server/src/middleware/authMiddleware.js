import { Admin } from '../models/Admin.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/jwt.js';

function extractBearerToken(authorizationHeader) {
  if (!authorizationHeader || typeof authorizationHeader !== 'string') {
    return null;
  }
  const [scheme, token, ...extra] = authorizationHeader.trim().split(/\s+/);
  if (scheme !== 'Bearer' || !token || extra.length > 0) {
    return null;
  }
  return token;
}

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req.get('authorization'));
  if (!token) {
    throw new ApiError(401, 'Authentication required.');
  }

  const decoded = verifyAccessToken(token);
  if (!decoded?.sub || decoded.tv === undefined) {
    throw new ApiError(401, 'Invalid access token payload.');
  }

  const admin = await Admin.findById(decoded.sub).populate('role');
  if (!admin) {
    throw new ApiError(401, 'Administrator account no longer exists.');
  }

  if (!admin.isActive) {
    throw new ApiError(403, 'Administrator account is deactivated.');
  }

  if (admin.onboardingStatus === 'pending') {
    throw new ApiError(
      403,
      'Administrator onboarding is pending. Please complete password setup first.'
    );
  }

  if (admin.tokenVersion !== Number(decoded.tv)) {
    throw new ApiError(401, 'Session has been invalidated. Please log in again.');
  }

  if (!admin.role || !Array.isArray(admin.role.permissions)) {
    throw new ApiError(403, 'Administrator role configuration is invalid.');
  }

  req.admin = admin;
  req.auth = {
    adminId: admin._id.toString(),
    role: admin.role.name,
    permissions: admin.role.permissions,
  };

  next();
});

export function requirePermission(...requiredPermissions) {
  return (req, _res, next) => {
    if (!req.admin || !req.auth) {
      return next(new ApiError(401, 'Authentication required.'));
    }

    const granted = new Set(req.auth.permissions || []);
    const hasAll = requiredPermissions.every((permission) =>
      granted.has(permission)
    );

    if (!hasAll) {
      return next(new ApiError(403, 'Insufficient permissions.'));
    }

    return next();
  };
}
