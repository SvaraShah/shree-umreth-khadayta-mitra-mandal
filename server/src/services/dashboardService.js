import { PERMISSIONS, SYSTEM_ROLES } from '../constants/rbac.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { Admin } from '../models/Admin.js';
import { Role } from '../models/Role.js';
import { serializeActivityLog } from './activityLogService.js';

const UNAVAILABLE_MODULES_BY_ROLE = Object.freeze({
  [SYSTEM_ROLES.SUPER_ADMIN]: [
    { key: 'settings', label: 'Website Settings', plannedIn: 'Milestone 3.2B' },
    { key: 'pages', label: 'About Us Content', plannedIn: 'Milestone 3.2B' },
    { key: 'enquiries', label: 'Contact Enquiries', plannedIn: 'Milestone 3.2B' },
    { key: 'presidents', label: 'Our Presidents', plannedIn: 'Phase 4' },
    { key: 'committee', label: 'Current Committee', plannedIn: 'Phase 4' },
    { key: 'gallery', label: 'Photo Gallery', plannedIn: 'Phase 5' },
    { key: 'events', label: 'Events', plannedIn: 'Phase 6' },
    { key: 'announcements', label: 'Announcements', plannedIn: 'Phase 6' },
  ],
  [SYSTEM_ROLES.CONTENT_ADMIN]: [
    { key: 'pages', label: 'About Us Content', plannedIn: 'Milestone 3.2B' },
    { key: 'enquiries', label: 'Contact Enquiries', plannedIn: 'Milestone 3.2B' },
    { key: 'presidents', label: 'Our Presidents', plannedIn: 'Phase 4' },
    { key: 'committee', label: 'Current Committee', plannedIn: 'Phase 4' },
    { key: 'gallery', label: 'Photo Gallery', plannedIn: 'Phase 5' },
    { key: 'events', label: 'Events', plannedIn: 'Phase 6' },
    { key: 'announcements', label: 'Announcements', plannedIn: 'Phase 6' },
  ],
  [SYSTEM_ROLES.EVENTS_GALLERY_ADMIN]: [
    { key: 'gallery', label: 'Photo Gallery', plannedIn: 'Phase 5' },
    { key: 'events', label: 'Events', plannedIn: 'Phase 6' },
  ],
});

export async function getDashboardSummary({ admin }) {
  const roleName = admin.role?.name || '';
  const permissions = new Set(admin.role?.permissions || []);

  const summary = {
    role: roleName,
    metrics: {},
    unavailableModules: UNAVAILABLE_MODULES_BY_ROLE[roleName] || [],
  };

  if (
    permissions.has(PERMISSIONS.ADMINS_MANAGE) &&
    permissions.has(PERMISSIONS.ROLES_READ) &&
    permissions.has(PERMISSIONS.ACTIVITY_READ)
  ) {
    const [
      totalAdmins,
      activeAdmins,
      inactiveAdmins,
      pendingOnboardingAdmins,
      totalRoles,
      totalActivityLogs,
      recentLogs,
      roles,
      roleCounts,
    ] = await Promise.all([
      Admin.countDocuments({}),
      Admin.countDocuments({ isActive: true }),
      Admin.countDocuments({ isActive: false }),
      Admin.countDocuments({ onboardingStatus: 'pending' }),
      Role.countDocuments({}),
      ActivityLog.countDocuments({}),
      ActivityLog.find({}).sort({ createdAt: -1 }).limit(5),
      Role.find({}).select('_id name'),
      Admin.aggregate([
        { $group: { _id: '$role', count: { $sum: 1 } } },
      ]),
    ]);

    const roleIdToName = new Map(
      roles.map((r) => [r._id.toString(), r.name])
    );
    const byRole = {};
    for (const r of roles) {
      byRole[r.name] = 0;
    }
    for (const entry of roleCounts) {
      const name = entry._id ? roleIdToName.get(entry._id.toString()) : null;
      if (name) {
        byRole[name] = entry.count;
      }
    }

    summary.metrics.admins = {
      total: totalAdmins,
      active: activeAdmins,
      inactive: inactiveAdmins,
      pendingOnboarding: pendingOnboardingAdmins,
      byRole,
    };
    summary.metrics.roles = {
      total: totalRoles,
    };
    summary.metrics.activityLogs = {
      total: totalActivityLogs,
    };
    summary.recentActivities = recentLogs.map(serializeActivityLog);
  }

  return summary;
}
