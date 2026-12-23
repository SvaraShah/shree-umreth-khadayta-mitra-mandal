import { SYSTEM_ROLES } from '../constants/rbac.js';
import { Admin } from '../models/Admin.js';
import { Role } from '../models/Role.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Prevents deactivation or demotion of the last active, onboarded Super Admin account.
 * Acquires a transactional write lock on the shared super_admin Role document
 * before counting active completed Super Admins so concurrent mutations are serialized.
 */
export async function assertNotLastActiveSuperAdmin({
  targetAdmin,
  nextRoleId = null,
  nextIsActive = null,
  session = null,
}) {
  const superAdminRole = await Role.findOne({
    name: SYSTEM_ROLES.SUPER_ADMIN,
  }).session(session);

  if (!superAdminRole) {
    throw new ApiError(500, 'System role super_admin is not configured.');
  }

  const targetRoleId = targetAdmin.role?._id
    ? targetAdmin.role._id.toString()
    : String(targetAdmin.role);

  const isCurrentlySuperAdmin = targetRoleId === superAdminRole._id.toString();
  const isCompleted = targetAdmin.onboardingStatus !== 'pending';
  if (!isCurrentlySuperAdmin || !targetAdmin.isActive || !isCompleted) {
    return;
  }

  const willBeDeactivated = nextIsActive === false;
  const willBeDemoted =
    nextRoleId !== null &&
    nextRoleId !== undefined &&
    String(nextRoleId) !== superAdminRole._id.toString();

  if (!willBeDeactivated && !willBeDemoted) {
    return;
  }

  // Serialize concurrent Super Admin deactivation/demotion transactions.
  await Role.findByIdAndUpdate(
    superAdminRole._id,
    { $inc: { lockVersion: 1 } },
    { new: true, session }
  );

  const otherActiveSuperAdmins = await Admin.countDocuments({
    _id: { $ne: targetAdmin._id },
    role: superAdminRole._id,
    isActive: true,
    onboardingStatus: { $ne: 'pending' },
  }).session(session);

  if (otherActiveSuperAdmins === 0) {
    throw new ApiError(
      409,
      'Cannot deactivate or demote the last active Super Admin.'
    );
  }
}
