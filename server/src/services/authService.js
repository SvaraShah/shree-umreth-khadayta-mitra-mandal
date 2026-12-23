import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Admin } from '../models/Admin.js';
import { PasswordResetToken } from '../models/PasswordResetToken.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { ApiError } from '../utils/ApiError.js';
import {
  comparePassword,
  generateFamilyId,
  generateOpaqueToken,
  hashPassword,
  hashToken,
} from '../utils/crypto.js';
import { runWithTransaction } from '../utils/dbTransaction.js';
import { signAccessToken } from '../utils/jwt.js';
import { recordActivity } from './activityLogService.js';
import {
  buildPasswordResetUrl,
  sendPasswordResetEmail,
} from './emailService.js';

export const REFRESH_COOKIE_NAME = 'refreshToken';

export function getRefreshCookieOptions(expiresAt) {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/api/auth',
    expires: expiresAt,
  };
}

export function getRefreshCookieClearOptions() {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/api/auth',
  };
}

export function serializeAdmin(admin) {
  const role = admin.role && typeof admin.role === 'object' ? admin.role : null;

  return {
    id: admin._id.toString(),
    fullName: admin.fullName,
    email: admin.email,
    isActive: Boolean(admin.isActive),
    onboardingStatus: admin.onboardingStatus || 'completed',
    lastLoginAt: admin.lastLoginAt || null,
    createdAt: admin.createdAt || null,
    updatedAt: admin.updatedAt || null,
    role: role
      ? {
          id: role._id?.toString() || null,
          name: role.name,
          displayName: role.displayName,
          description: role.description,
          permissions: Array.isArray(role.permissions) ? role.permissions : [],
        }
      : null,
  };
}

export async function loginAdmin({
  email,
  password,
  ipAddress = '',
  userAgent = '',
}) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const admin = await Admin.findOne({ email: normalizedEmail })
    .select('+passwordHash')
    .populate('role');

  const passwordValid = await comparePassword(password, admin?.passwordHash);

  if (!admin || !passwordValid) {
    await recordActivity({
      actor: admin?._id || null,
      actorEmail: normalizedEmail,
      actorRole: admin?.role?.name || '',
      action: 'auth.login.failed',
      resourceType: 'auth',
      resourceId: admin?._id?.toString() || null,
      summary: `Failed login attempt for ${normalizedEmail}`,
      metadata: { reason: 'invalid_credentials' },
      ipAddress,
    });

    throw new ApiError(401, 'Invalid email or password.');
  }

  if (!admin.isActive) {
    await recordActivity({
      actor: admin._id,
      actorEmail: admin.email,
      actorRole: admin.role?.name || '',
      action: 'auth.login.blocked_inactive',
      resourceType: 'auth',
      resourceId: admin._id.toString(),
      summary: `Blocked login attempt for deactivated account ${admin.email}`,
      metadata: { reason: 'account_inactive' },
      ipAddress,
    });

    throw new ApiError(403, 'Administrator account is deactivated.');
  }

  if (admin.onboardingStatus === 'pending') {
    await recordActivity({
      actor: admin._id,
      actorEmail: admin.email,
      actorRole: admin.role?.name || '',
      action: 'auth.login.blocked_pending',
      resourceType: 'auth',
      resourceId: admin._id.toString(),
      summary: `Blocked login attempt for pending onboarding account ${admin.email}`,
      metadata: { reason: 'onboarding_pending' },
      ipAddress,
    });

    throw new ApiError(
      403,
      'Administrator onboarding is pending. Please complete password setup first.'
    );
  }

  if (!admin.role) {
    throw new ApiError(403, 'Administrator role configuration is invalid.');
  }

  const now = new Date();
  const refreshExpiresAt = new Date(
    now.getTime() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000
  );
  const rawRefreshToken = generateOpaqueToken(64);
  const tokenHash = hashToken(rawRefreshToken);
  const familyId = generateFamilyId();

  await runWithTransaction(async (session) => {
    admin.lastLoginAt = now;
    await admin.save({ session });

    await RefreshToken.create(
      [
        {
          admin: admin._id,
          tokenHash,
          familyId,
          expiresAt: refreshExpiresAt,
          userAgent: String(userAgent || '').slice(0, 512),
          ipAddress: String(ipAddress || '').slice(0, 128),
        },
      ],
      { session }
    );

    await recordActivity(
      {
        actor: admin._id,
        actorEmail: admin.email,
        actorRole: admin.role.name,
        action: 'auth.login.success',
        resourceType: 'auth',
        resourceId: admin._id.toString(),
        summary: `Administrator ${admin.email} logged in`,
        metadata: { familyId },
        ipAddress,
      },
      session
    );
  });

  const accessToken = signAccessToken({
    adminId: admin._id,
    tokenVersion: admin.tokenVersion,
  });

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    refreshExpiresAt,
    admin: serializeAdmin(admin),
  };
}

export async function refreshAdminSession({
  rawRefreshToken,
  ipAddress = '',
  userAgent = '',
}) {
  if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
    throw new ApiError(401, 'Refresh token is required.');
  }

  const presentedHash = hashToken(rawRefreshToken);
  const nextRawToken = generateOpaqueToken(64);
  const nextHash = hashToken(nextRawToken);
  const now = new Date();
  const refreshExpiresAt = new Date(
    now.getTime() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000
  );

  const outcome = await runWithTransaction(async (session) => {
    const claimed = await RefreshToken.findOneAndUpdate(
      {
        tokenHash: presentedHash,
        revokedAt: null,
        expiresAt: { $gt: now },
      },
      {
        $set: {
          revokedAt: now,
          revokedReason: 'rotated',
          replacedByHash: nextHash,
        },
      },
      { new: false, session }
    );

    if (!claimed) {
      const existing = await RefreshToken.findOne(
        { tokenHash: presentedHash },
        null,
        { session }
      );

      if (existing && existing.revokedAt !== null) {
        await RefreshToken.updateMany(
          { familyId: existing.familyId, revokedAt: null },
          {
            $set: {
              revokedAt: now,
              revokedReason: 'reuse_detected',
            },
          },
          { session }
        );

        await recordActivity(
          {
            actor: existing.admin,
            action: 'auth.refresh.reuse_detected',
            resourceType: 'auth',
            resourceId: existing.admin.toString(),
            summary: `Revoked refresh token reuse detected; invalidated token family ${existing.familyId}`,
            metadata: { familyId: existing.familyId },
            ipAddress,
          },
          session
        );

        return { status: 'reuse_detected' };
      }

      return { status: 'invalid_or_expired' };
    }

    const admin = await Admin.findById(claimed.admin)
      .populate('role')
      .session(session);

    if (!admin) {
      await RefreshToken.updateMany(
        { familyId: claimed.familyId, revokedAt: null },
        { $set: { revokedAt: now, revokedReason: 'admin_missing' } },
        { session }
      );
      return { status: 'admin_missing' };
    }

    if (!admin.isActive) {
      await RefreshToken.updateMany(
        { familyId: claimed.familyId, revokedAt: null },
        { $set: { revokedAt: now, revokedReason: 'account_inactive' } },
        { session }
      );
      return { status: 'inactive' };
    }

    if (admin.onboardingStatus === 'pending') {
      await RefreshToken.updateMany(
        { familyId: claimed.familyId, revokedAt: null },
        { $set: { revokedAt: now, revokedReason: 'onboarding_pending' } },
        { session }
      );
      return { status: 'onboarding_pending' };
    }

    if (!admin.role) {
      return { status: 'invalid_role' };
    }

    await RefreshToken.create(
      [
        {
          admin: admin._id,
          tokenHash: nextHash,
          familyId: claimed.familyId,
          expiresAt: refreshExpiresAt,
          userAgent: String(userAgent || '').slice(0, 512),
          ipAddress: String(ipAddress || '').slice(0, 128),
        },
      ],
      { session }
    );

    const accessToken = signAccessToken({
      adminId: admin._id,
      tokenVersion: admin.tokenVersion,
    });

    return {
      status: 'ok',
      accessToken,
      refreshToken: nextRawToken,
      refreshExpiresAt,
      admin: serializeAdmin(admin),
    };
  });

  if (outcome.status === 'reuse_detected') {
    throw new ApiError(
      401,
      'Refresh token reuse detected. Session has been revoked.'
    );
  }
  if (outcome.status === 'inactive') {
    throw new ApiError(403, 'Administrator account is deactivated.');
  }
  if (outcome.status === 'onboarding_pending') {
    throw new ApiError(
      403,
      'Administrator onboarding is pending. Please complete password setup first.'
    );
  }
  if (outcome.status === 'invalid_role') {
    throw new ApiError(403, 'Administrator role configuration is invalid.');
  }
  if (outcome.status !== 'ok') {
    throw new ApiError(401, 'Invalid or expired refresh token.');
  }

  return outcome;
}

export async function logoutAdmin({
  rawRefreshToken = null,
  actorAdmin = null,
  ipAddress = '',
}) {
  const now = new Date();
  let revokedToken = null;

  if (rawRefreshToken && typeof rawRefreshToken === 'string') {
    const tokenHash = hashToken(rawRefreshToken);
    revokedToken = await RefreshToken.findOneAndUpdate(
      { tokenHash, revokedAt: null },
      { $set: { revokedAt: now, revokedReason: 'logout' } },
      { new: false }
    );
  }

  const targetAdminId = actorAdmin?._id || revokedToken?.admin || null;
  if (targetAdminId) {
    const admin =
      actorAdmin || (await Admin.findById(targetAdminId).populate('role'));
    await recordActivity({
      actor: targetAdminId,
      actorEmail: admin?.email || '',
      actorRole: admin?.role?.name || '',
      action: 'auth.logout',
      resourceType: 'auth',
      resourceId: String(targetAdminId),
      summary: `Administrator ${admin?.email || targetAdminId} logged out`,
      metadata: revokedToken ? { familyId: revokedToken.familyId } : {},
      ipAddress,
    });
  }
}

export async function changeAdminPassword({
  adminId,
  currentPassword,
  newPassword,
  ipAddress = '',
}) {
  const admin = await Admin.findById(adminId)
    .select('+passwordHash')
    .populate('role');

  if (!admin) {
    throw new ApiError(404, 'Administrator account not found.');
  }
  if (!admin.isActive) {
    throw new ApiError(403, 'Administrator account is deactivated.');
  }

  const currentValid = await comparePassword(currentPassword, admin.passwordHash);
  if (!currentValid) {
    throw new ApiError(401, 'Current password is incorrect.');
  }

  const newHash = await hashPassword(newPassword);
  const now = new Date();

  await runWithTransaction(async (session) => {
    admin.passwordHash = newHash;
    admin.tokenVersion += 1;
    await admin.save({ session });

    await RefreshToken.updateMany(
      { admin: admin._id, revokedAt: null },
      { $set: { revokedAt: now, revokedReason: 'password_changed' } },
      { session }
    );

    await recordActivity(
      {
        actor: admin._id,
        actorEmail: admin.email,
        actorRole: admin.role?.name || '',
        action: 'auth.password_change',
        resourceType: 'admin',
        resourceId: admin._id.toString(),
        summary: `Administrator ${admin.email} changed their password`,
        metadata: { sessionsRevoked: true },
        ipAddress,
      },
      session
    );
  });
}

export function classifyDiagnosticError(error) {
  if (error instanceof ApiError) {
    if (error.statusCode === 503) return 'smtp_not_configured';
    if (error.statusCode === 502) return 'smtp_delivery_error';
    return 'operational_api_error';
  }

  const name = error?.name || '';
  if (name === 'MongoNetworkError' || name === 'MongoServerSelectionError') {
    return 'database_network_error';
  }
  if (name === 'MongoServerError') {
    return 'database_server_error';
  }
  if (name === 'ValidationError' || name === 'CastError') {
    return 'database_validation_error';
  }
  if (name === 'MongooseError') {
    return 'database_error';
  }

  return 'unexpected_error';
}

export async function initiateAdminPasswordReset({
  targetAdminId,
  actorAdmin,
  ipAddress = '',
}) {
  if (!mongoose.Types.ObjectId.isValid(targetAdminId)) {
    throw new ApiError(400, 'Invalid administrator identifier.');
  }

  const targetAdmin = await Admin.findById(targetAdminId).populate('role');
  if (!targetAdmin) {
    throw new ApiError(404, 'Target administrator not found.');
  }
  if (!targetAdmin.isActive) {
    throw new ApiError(
      400,
      'Cannot initiate password reset for a deactivated administrator.'
    );
  }
  if (targetAdmin.onboardingStatus === 'pending') {
    throw new ApiError(
      400,
      'Cannot initiate password reset while administrator onboarding is pending.'
    );
  }

  const rawResetToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawResetToken);
  const correlationId = generateFamilyId();
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + env.passwordResetTtlMinutes * 60 * 1000
  );
  const resetUrl = buildPasswordResetUrl(rawResetToken);

  await runWithTransaction(async (session) => {
    await PasswordResetToken.updateMany(
      { admin: targetAdmin._id, purpose: 'reset', usedAt: null },
      { $set: { usedAt: now } },
      { session }
    );

    await PasswordResetToken.create(
      [
        {
          admin: targetAdmin._id,
          tokenHash,
          purpose: 'reset',
          expiresAt,
          createdBy: actorAdmin._id,
        },
      ],
      { session }
    );

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'admin.password_reset.initiate',
        resourceType: 'admin',
        resourceId: targetAdmin._id.toString(),
        summary: `Super Admin ${actorAdmin.email} initiated password reset for ${targetAdmin.email}`,
        metadata: {
          correlationId,
          targetAdminId: targetAdmin._id.toString(),
          targetEmail: targetAdmin.email,
          expiresAt: expiresAt.toISOString(),
        },
        ipAddress,
      },
      session
    );
  });

  try {
    await sendPasswordResetEmail({
      toEmail: targetAdmin.email,
      fullName: targetAdmin.fullName,
      resetUrl,
      expiresInMinutes: env.passwordResetTtlMinutes,
    });
  } catch (emailError) {
    let tokenInvalidationStatus = 'failed';
    let tokenInvalidated = false;
    let invalidationErrorCategory = null;

    // Conditionally invalidate only this specific unused token so newer replacement
    // tokens or concurrently consumed tokens cannot be clobbered.
    try {
      const updatedToken = await PasswordResetToken.findOneAndUpdate(
        { tokenHash, purpose: 'reset', usedAt: null },
        { $set: { usedAt: new Date() } }
      );
      tokenInvalidated = Boolean(updatedToken);
      tokenInvalidationStatus = updatedToken
        ? 'invalidated'
        : 'already_consumed_or_replaced';
    } catch (cleanupError) {
      tokenInvalidated = false;
      tokenInvalidationStatus = 'failed';
      invalidationErrorCategory = classifyDiagnosticError(cleanupError);
      console.error('[Auth] Password reset cleanup failure', {
        correlationId,
        operation: 'password_reset_token_invalidation',
        errorCategory: invalidationErrorCategory,
        targetAdminId: targetAdmin._id.toString(),
      });
    }

    try {
      await recordActivity({
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'admin.password_reset.delivery_failed',
        resourceType: 'admin',
        resourceId: targetAdmin._id.toString(),
        summary: `Password reset email delivery failed for ${targetAdmin.email}`,
        metadata: {
          correlationId,
          targetAdminId: targetAdmin._id.toString(),
          targetEmail: targetAdmin.email,
          reason: 'smtp_delivery_failed',
          cleanupSucceeded: tokenInvalidated,
          cleanupStatus: tokenInvalidationStatus,
          cleanupOperation: 'password_reset_token_invalidation',
          cleanupErrorCategory: invalidationErrorCategory,
          deliveryStatusCode: emailError.statusCode || 502,
          deliveryErrorCategory: classifyDiagnosticError(emailError),
        },
        ipAddress,
      });
    } catch (auditError) {
      console.error('[Auth] Password reset audit failure', {
        correlationId,
        operation: 'password_reset_delivery_failure_audit',
        errorCategory: classifyDiagnosticError(auditError),
        targetAdminId: targetAdmin._id.toString(),
      });
    }

    throw emailError;
  }
}

export async function completeAdminPasswordReset({
  token,
  newPassword,
  ipAddress = '',
}) {
  const tokenHash = hashToken(token);
  const now = new Date();
  const newHash = await hashPassword(newPassword);

  const outcome = await runWithTransaction(async (session) => {
    const resetRecord = await PasswordResetToken.findOneAndUpdate(
      {
        tokenHash,
        purpose: 'reset',
        usedAt: null,
        expiresAt: { $gt: now },
      },
      { $set: { usedAt: now } },
      { new: false, session }
    );

    if (!resetRecord) {
      return { status: 'invalid_or_expired' };
    }

    const admin = await Admin.findById(resetRecord.admin)
      .select('+passwordHash')
      .populate('role')
      .session(session);

    if (!admin) {
      return { status: 'admin_missing' };
    }

    if (!admin.isActive) {
      return { status: 'inactive' };
    }

    if (admin.onboardingStatus === 'pending') {
      return { status: 'onboarding_pending' };
    }

    admin.passwordHash = newHash;
    admin.tokenVersion += 1;
    await admin.save({ session });

    await RefreshToken.updateMany(
      { admin: admin._id, revokedAt: null },
      { $set: { revokedAt: now, revokedReason: 'password_reset' } },
      { session }
    );

    await recordActivity(
      {
        actor: admin._id,
        actorEmail: admin.email,
        actorRole: admin.role?.name || '',
        action: 'auth.password_reset.complete',
        resourceType: 'admin',
        resourceId: admin._id.toString(),
        summary: `Administrator ${admin.email} completed password reset`,
        metadata: { sessionsRevoked: true },
        ipAddress,
      },
      session
    );

    return { status: 'ok' };
  });

  if (outcome.status === 'inactive') {
    throw new ApiError(403, 'Administrator account is deactivated.');
  }
  if (outcome.status === 'onboarding_pending') {
    throw new ApiError(
      400,
      'Administrator onboarding is pending. Please use the onboarding setup link.'
    );
  }
  if (outcome.status !== 'ok') {
    throw new ApiError(400, 'Password reset token is invalid, expired, or already used.');
  }
}

export async function completeAdminPasswordSetup({
  token,
  newPassword,
  ipAddress = '',
}) {
  const tokenHash = hashToken(token);
  const now = new Date();
  const newHash = await hashPassword(newPassword);

  const outcome = await runWithTransaction(async (session) => {
    const setupRecord = await PasswordResetToken.findOneAndUpdate(
      {
        tokenHash,
        purpose: 'setup',
        usedAt: null,
        expiresAt: { $gt: now },
      },
      { $set: { usedAt: now } },
      { new: false, session }
    );

    if (!setupRecord) {
      return { status: 'invalid_or_expired' };
    }

    const admin = await Admin.findById(setupRecord.admin)
      .select('+passwordHash')
      .populate('role')
      .session(session);

    if (!admin) {
      return { status: 'admin_missing' };
    }

    if (!admin.isActive) {
      return { status: 'inactive' };
    }

    if (admin.onboardingStatus !== 'pending') {
      return { status: 'already_completed' };
    }

    admin.passwordHash = newHash;
    admin.onboardingStatus = 'completed';
    admin.tokenVersion += 1;
    await admin.save({ session });

    await RefreshToken.updateMany(
      { admin: admin._id, revokedAt: null },
      { $set: { revokedAt: now, revokedReason: 'onboarding_completed' } },
      { session }
    );

    await recordActivity(
      {
        actor: admin._id,
        actorEmail: admin.email,
        actorRole: admin.role?.name || '',
        action: 'auth.onboarding.complete',
        resourceType: 'admin',
        resourceId: admin._id.toString(),
        summary: `Administrator ${admin.email} completed onboarding password setup`,
        metadata: { onboardingStatus: 'completed' },
        ipAddress,
      },
      session
    );

    return { status: 'ok', admin: serializeAdmin(admin) };
  });

  if (outcome.status === 'inactive') {
    throw new ApiError(403, 'Administrator account is deactivated.');
  }
  if (outcome.status === 'already_completed') {
    throw new ApiError(400, 'Administrator onboarding has already been completed.');
  }
  if (outcome.status !== 'ok') {
    throw new ApiError(400, 'Password setup token is invalid, expired, or already used.');
  }

  return outcome.admin;
}
