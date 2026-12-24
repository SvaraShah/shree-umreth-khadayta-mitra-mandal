import mongoose from 'mongoose';
import { SYSTEM_ROLES } from '../constants/rbac.js';
import { Admin } from '../models/Admin.js';
import { Enquiry } from '../models/Enquiry.js';
import { PasswordResetToken } from '../models/PasswordResetToken.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { Role } from '../models/Role.js';
import { ApiError } from '../utils/ApiError.js';
import {
  generateFamilyId,
  generateOpaqueToken,
  hashPassword,
  hashToken,
} from '../utils/crypto.js';
import { runWithTransaction } from '../utils/dbTransaction.js';
import { escapeRegExp } from '../utils/regex.js';
import { recordActivity } from './activityLogService.js';
import { assertNotLastActiveSuperAdmin } from './adminGuardService.js';
import { classifyDiagnosticError, serializeAdmin } from './authService.js';
import { buildAdminSetupUrl, sendAdminSetupEmail } from './emailService.js';

export const ADMIN_SETUP_TTL_HOURS = 24;

export async function listAdmins({
  page = 1,
  limit = 20,
  role,
  isActive,
  onboardingStatus,
  search,
}) {
  const filter = {};

  if (role) {
    const roleDoc = await Role.findOne({ name: role });
    if (!roleDoc) {
      return {
        admins: [],
        pagination: { page, limit, total: 0, totalPages: 0 },
      };
    }
    filter.role = roleDoc._id;
  }

  if (typeof isActive === 'boolean') {
    filter.isActive = isActive;
  }

  if (onboardingStatus) {
    filter.onboardingStatus = onboardingStatus;
  }

  if (search && search.trim()) {
    const pattern = new RegExp(escapeRegExp(search.trim()), 'i');
    filter.$or = [{ fullName: pattern }, { email: pattern }];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Admin.find(filter)
      .populate('role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Admin.countDocuments(filter),
  ]);

  return {
    admins: items.map(serializeAdmin),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function createAdminWithOnboarding({
  fullName,
  email,
  role: roleName,
  actorAdmin,
  ipAddress = '',
}) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const correlationId = generateFamilyId();
  const rawInitialPassword = generateOpaqueToken(32);
  const passwordHash = await hashPassword(rawInitialPassword);
  const rawSetupToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawSetupToken);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + ADMIN_SETUP_TTL_HOURS * 60 * 60 * 1000
  );

  let createdAdmin;

  try {
    createdAdmin = await runWithTransaction(async (session) => {
      const targetRole = await Role.findOne({ name: roleName }).session(
        session
      );
      if (!targetRole) {
        throw new ApiError(400, 'Invalid system role specified.');
      }

      const existing = await Admin.findOne({
        email: normalizedEmail,
      }).session(session);
      if (existing) {
        throw new ApiError(
          409,
          'An administrator with this email already exists.'
        );
      }

      const [adminDoc] = await Admin.create(
        [
          {
            fullName: fullName.trim(),
            email: normalizedEmail,
            passwordHash,
            role: targetRole._id,
            isActive: true,
            onboardingStatus: 'pending',
            createdBy: actorAdmin._id,
          },
        ],
        { session }
      );

      await PasswordResetToken.create(
        [
          {
            admin: adminDoc._id,
            tokenHash,
            purpose: 'setup',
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
          action: 'admin.create',
          resourceType: 'admin',
          resourceId: adminDoc._id.toString(),
          summary: `Super Admin ${actorAdmin.email} created administrator ${normalizedEmail} (${targetRole.name})`,
          metadata: {
            correlationId,
            targetAdminId: adminDoc._id.toString(),
            targetEmail: normalizedEmail,
            role: targetRole.name,
            onboardingStatus: 'pending',
          },
          ipAddress,
        },
        session
      );

      const populatedAdmin = await Admin.findById(adminDoc._id)
        .populate('role')
        .session(session);
      return populatedAdmin;
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(
        409,
        'An administrator with this email already exists.'
      );
    }
    throw error;
  }

  await deliverOnboardingSetupEmail({
    targetAdmin: createdAdmin,
    rawSetupToken,
    tokenHash,
    correlationId,
    actorAdmin,
    ipAddress,
  });

  return serializeAdmin(createdAdmin);
}

async function deliverOnboardingSetupEmail({
  targetAdmin,
  rawSetupToken,
  tokenHash,
  correlationId,
  actorAdmin,
  ipAddress = '',
}) {
  const setupUrl = buildAdminSetupUrl(rawSetupToken);

  try {
    await sendAdminSetupEmail({
      toEmail: targetAdmin.email,
      fullName: targetAdmin.fullName,
      setupUrl,
      expiresInHours: ADMIN_SETUP_TTL_HOURS,
    });
  } catch (emailError) {
    let tokenInvalidated = false;
    let tokenInvalidationStatus = 'failed';
    let invalidationErrorCategory = null;

    try {
      const updatedToken = await PasswordResetToken.findOneAndUpdate(
        { tokenHash, purpose: 'setup', usedAt: null },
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
      console.error('[Admin] Onboarding setup token cleanup failure', {
        correlationId,
        operation: 'admin_setup_token_invalidation',
        errorCategory: invalidationErrorCategory,
        targetAdminId: targetAdmin._id.toString(),
      });
    }

    try {
      await recordActivity({
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'admin.onboarding.delivery_failed',
        resourceType: 'admin',
        resourceId: targetAdmin._id.toString(),
        summary: `Administrator onboarding email delivery failed for ${targetAdmin.email}`,
        metadata: {
          correlationId,
          targetAdminId: targetAdmin._id.toString(),
          targetEmail: targetAdmin.email,
          reason: 'smtp_delivery_failed',
          cleanupSucceeded: tokenInvalidated,
          cleanupStatus: tokenInvalidationStatus,
          cleanupOperation: 'admin_setup_token_invalidation',
          cleanupErrorCategory: invalidationErrorCategory,
          deliveryStatusCode: emailError.statusCode || 502,
          deliveryErrorCategory: classifyDiagnosticError(emailError),
        },
        ipAddress,
      });
    } catch (auditError) {
      console.error('[Admin] Onboarding audit failure', {
        correlationId,
        operation: 'admin_onboarding_delivery_failure_audit',
        errorCategory: classifyDiagnosticError(auditError),
        targetAdminId: targetAdmin._id.toString(),
      });
    }

    throw emailError;
  }
}

export async function resendAdminOnboardingSetup({
  targetAdminId,
  actorAdmin,
  ipAddress = '',
}) {
  if (!mongoose.Types.ObjectId.isValid(targetAdminId)) {
    throw new ApiError(400, 'Invalid administrator identifier.');
  }

  const rawSetupToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawSetupToken);
  const correlationId = generateFamilyId();
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + ADMIN_SETUP_TTL_HOURS * 60 * 60 * 1000
  );

  const targetAdmin = await runWithTransaction(async (session) => {
    // Acquire a transactional write lock on the target Admin document first so
    // concurrent resend requests serialize even when zero unused tokens exist.
    const adminDoc = await Admin.findByIdAndUpdate(
      targetAdminId,
      { $inc: { onboardingLockVersion: 1 } },
      { new: true, session }
    ).populate('role');

    if (!adminDoc) {
      throw new ApiError(404, 'Administrator not found.');
    }

    if (!adminDoc.isActive) {
      throw new ApiError(
        400,
        'Cannot resend onboarding setup for a deactivated administrator.'
      );
    }

    if (adminDoc.onboardingStatus !== 'pending') {
      throw new ApiError(
        400,
        'Administrator has already completed onboarding setup.'
      );
    }

    await PasswordResetToken.updateMany(
      { admin: adminDoc._id, purpose: 'setup', usedAt: null },
      { $set: { usedAt: now } },
      { session }
    );

    await PasswordResetToken.create(
      [
        {
          admin: adminDoc._id,
          tokenHash,
          purpose: 'setup',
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
        action: 'admin.onboarding.resend_initiate',
        resourceType: 'admin',
        resourceId: adminDoc._id.toString(),
        summary: `Super Admin ${actorAdmin.email} resent onboarding setup for ${adminDoc.email}`,
        metadata: {
          correlationId,
          targetAdminId: adminDoc._id.toString(),
          targetEmail: adminDoc.email,
          expiresAt: expiresAt.toISOString(),
        },
        ipAddress,
      },
      session
    );

    return adminDoc;
  });

  await deliverOnboardingSetupEmail({
    targetAdmin,
    rawSetupToken,
    tokenHash,
    correlationId,
    actorAdmin,
    ipAddress,
  });

  return serializeAdmin(targetAdmin);
}

export async function updateAdmin({
  targetAdminId,
  updates,
  actorAdmin,
  ipAddress = '',
}) {
  if (!mongoose.Types.ObjectId.isValid(targetAdminId)) {
    throw new ApiError(400, 'Invalid administrator identifier.');
  }

  const updatedAdmin = await runWithTransaction(async (session) => {
    const targetAdmin = await Admin.findById(targetAdminId)
      .populate('role')
      .session(session);

    if (!targetAdmin) {
      throw new ApiError(404, 'Administrator not found.');
    }

    const isSelf = targetAdmin._id.toString() === actorAdmin._id.toString();

    if (isSelf && updates.isActive === false) {
      throw new ApiError(409, 'You cannot deactivate your own account.');
    }

    let nextRole = null;
    if (updates.role !== undefined) {
      nextRole = await Role.findOne({ name: updates.role }).session(session);
      if (!nextRole) {
        throw new ApiError(400, 'Invalid system role specified.');
      }

      if (
        isSelf &&
        nextRole._id.toString() !== targetAdmin.role._id.toString()
      ) {
        throw new ApiError(409, 'You cannot change your own role.');
      }
    }

    await assertNotLastActiveSuperAdmin({
      targetAdmin,
      nextRoleId: nextRole ? nextRole._id : null,
      nextIsActive: updates.isActive ?? null,
      session,
    });

    const previousRoleName = targetAdmin.role?.name || '';
    const previousIsActive = Boolean(targetAdmin.isActive);
    const previousName = targetAdmin.fullName;

    const changedFields = [];

    if (
      updates.fullName !== undefined &&
      updates.fullName.trim() !== targetAdmin.fullName
    ) {
      targetAdmin.fullName = updates.fullName.trim();
      changedFields.push('fullName');
    }

    let roleChanged = false;
    if (
      nextRole &&
      nextRole._id.toString() !== targetAdmin.role._id.toString()
    ) {
      targetAdmin.role = nextRole._id;
      roleChanged = true;
      changedFields.push('role');
    }

    let statusChanged = false;
    if (
      updates.isActive !== undefined &&
      updates.isActive !== targetAdmin.isActive
    ) {
      targetAdmin.isActive = updates.isActive;
      statusChanged = true;
      changedFields.push('isActive');
    }

    let sessionsRevoked = false;
    if (roleChanged || (statusChanged && targetAdmin.isActive === false)) {
      targetAdmin.tokenVersion += 1;
      const now = new Date();
      await RefreshToken.updateMany(
        { admin: targetAdmin._id, revokedAt: null },
        {
          $set: {
            revokedAt: now,
            revokedReason:
              targetAdmin.isActive === false
                ? 'account_deactivated'
                : 'role_changed',
          },
        },
        { session }
      );
      sessionsRevoked = true;
    }

    let unassignedOpenEnquiries = 0;
    if (roleChanged || statusChanged) {
      targetAdmin.assignmentLockVersion =
        (targetAdmin.assignmentLockVersion || 0) + 1;

      const effectiveRoleName = nextRole ? nextRole.name : previousRoleName;
      if (
        !targetAdmin.isActive ||
        effectiveRoleName !== SYSTEM_ROLES.CONTENT_ADMIN
      ) {
        const unassignResult = await Enquiry.updateMany(
          {
            handledBy: targetAdmin._id,
            status: { $in: ['new', 'in_review'] },
          },
          {
            $set: { handledBy: null },
            $inc: { version: 1 },
          },
          { session }
        );
        unassignedOpenEnquiries = unassignResult.modifiedCount || 0;
      }
    }

    await targetAdmin.save({ session });
    await targetAdmin.populate('role');

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'admin.update',
        resourceType: 'admin',
        resourceId: targetAdmin._id.toString(),
        summary: `Super Admin ${actorAdmin.email} updated administrator ${targetAdmin.email}`,
        metadata: {
          targetAdminId: targetAdmin._id.toString(),
          targetEmail: targetAdmin.email,
          changedFields,
          previousName,
          newName: targetAdmin.fullName,
          previousRole: previousRoleName,
          newRole: targetAdmin.role?.name || previousRoleName,
          previousIsActive,
          newIsActive: targetAdmin.isActive,
          sessionsRevoked,
          unassignedOpenEnquiries,
        },
        ipAddress,
      },
      session
    );

    return targetAdmin;
  });

  return serializeAdmin(updatedAdmin);
}
