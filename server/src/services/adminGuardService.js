import { SYSTEM_ROLES } from '../constants/rbac.js';
import { Admin } from '../models/Admin.js';
import { Role } from '../models/Role.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Prevents deactivation or demotion of the last active Super Admin account.
 */
export async function assertNotLastActiveSuperAdmin({
  targetAdmin,
  nextRoleId = null,
  nextIsActive = null,
  session = null,
}) {
  const superAdminRole = await Role.findOne(
    { name: SYSTEM_ROLES.SUPER_ADMIN },
    null,
    { session }
  );

  if (!superAdminRole) {
    throw new ApiError(500, 'System role super_admin is not configured.');
  }

  const targetRoleId = targetAdmin.role?._id
    ? targetAdmin.role._id.toString()
    : String(targetAdmin.role);

  const isCurrentlySuperAdmin = targetRoleId === superAdminRole._id.toString();
  if (!isCurrentlySuperAdmin || !targetAdmin.isActive) {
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

  const otherActiveSuperAdmins = await Admin.countDocuments(
    {
      _id: { $ne: targetAdmin._id },
      role: superAdminRole._id,
      isActive: true,
    },
    { session }
  );

  if (otherActiveSuperAdmins === 0) {
    throw new ApiError(
      409,
      'Cannot deactivate or demote the last active Super Admin.'
    );
  }
}
