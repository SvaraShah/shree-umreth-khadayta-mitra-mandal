import { PERMISSIONS, SYSTEM_ROLES } from '../constants/rbac.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { Admin } from '../models/Admin.js';
import { Enquiry, ENQUIRY_STATUSES } from '../models/Enquiry.js';
import { Page, PAGE_STATUSES } from '../models/Page.js';
import { Role } from '../models/Role.js';
import { Setting } from '../models/Setting.js';
import { serializeActivityLog } from './activityLogService.js';

const UNAVAILABLE_MODULES_BY_ROLE = Object.freeze({
  [SYSTEM_ROLES.SUPER_ADMIN]: [
    { key: 'presidents', label: 'Our Presidents', plannedIn: 'Phase 4' },
    { key: 'committee', label: 'Current Committee', plannedIn: 'Phase 4' },
    { key: 'gallery', label: 'Photo Gallery', plannedIn: 'Phase 5' },
    { key: 'events', label: 'Events', plannedIn: 'Phase 6' },
    { key: 'announcements', label: 'Announcements', plannedIn: 'Phase 6' },
  ],
  [SYSTEM_ROLES.CONTENT_ADMIN]: [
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

async function fetchAdminMetrics() {
  const [
    totalAdmins,
    activeAdmins,
    inactiveAdmins,
    pendingOnboardingAdmins,
    roles,
    roleCounts,
  ] = await Promise.all([
    Admin.countDocuments({}),
    Admin.countDocuments({ isActive: true }),
    Admin.countDocuments({ isActive: false }),
    Admin.countDocuments({ onboardingStatus: 'pending' }),
    Role.find({}).select('_id name'),
    Admin.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
  ]);

  const roleIdToName = new Map(roles.map((r) => [r._id.toString(), r.name]));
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

  return {
    total: totalAdmins,
    active: activeAdmins,
    inactive: inactiveAdmins,
    pendingOnboarding: pendingOnboardingAdmins,
    byRole,
  };
}

async function fetchRoleMetrics() {
  const totalRoles = await Role.countDocuments({});
  return { total: totalRoles };
}

async function fetchActivityMetrics() {
  const [totalActivityLogs, recentLogs] = await Promise.all([
    ActivityLog.countDocuments({}),
    ActivityLog.find({}).sort({ createdAt: -1 }).limit(5),
  ]);

  return {
    activityLogs: { total: totalActivityLogs },
    recentActivities: recentLogs.map(serializeActivityLog),
  };
}

async function fetchPageMetrics() {
  const statusCounts = await Page.aggregate([
    { $match: { isDeleted: false } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const counts = {};
  for (const status of PAGE_STATUSES) {
    counts[status] = 0;
  }

  let total = 0;
  for (const entry of statusCounts) {
    if (entry._id && Object.hasOwn(counts, entry._id)) {
      counts[entry._id] = entry.count;
      total += entry.count;
    }
  }

  return {
    total,
    published: counts.published,
    draft: counts.draft,
    unpublished: counts.unpublished,
    archived: counts.archived,
  };
}

async function fetchEnquiryMetrics() {
  const [statusCounts, unassigned] = await Promise.all([
    Enquiry.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Enquiry.countDocuments({
      handledBy: null,
      status: { $in: ['new', 'in_review'] },
    }),
  ]);

  const byStatus = {};
  for (const status of ENQUIRY_STATUSES) {
    byStatus[status] = 0;
  }

  let total = 0;
  for (const entry of statusCounts) {
    if (entry._id && Object.hasOwn(byStatus, entry._id)) {
      byStatus[entry._id] = entry.count;
      total += entry.count;
    }
  }

  return {
    total,
    pending: byStatus.new + byStatus.in_review,
    byStatus,
    unassigned,
  };
}

async function fetchSettingsMetadata() {
  const settingsMeta = await Setting.findOne({ key: 'site_settings' })
    .select('version updatedAt -_id')
    .lean();

  return {
    initialized: Boolean(settingsMeta),
    version: settingsMeta ? settingsMeta.version ?? 0 : null,
    lastUpdatedAt: settingsMeta?.updatedAt ?? null,
  };
}

export async function getDashboardSummary({ admin }) {
  const roleName = admin.role?.name || '';
  const permissions = new Set(admin.role?.permissions || []);

  const summary = {
    role: roleName,
    metrics: {},
    unavailableModules: UNAVAILABLE_MODULES_BY_ROLE[roleName] || [],
  };

  const tasks = [];

  if (permissions.has(PERMISSIONS.ADMINS_MANAGE)) {
    tasks.push(
      fetchAdminMetrics().then((admins) => {
        summary.metrics.admins = admins;
      })
    );
  }

  if (permissions.has(PERMISSIONS.ROLES_READ)) {
    tasks.push(
      fetchRoleMetrics().then((roles) => {
        summary.metrics.roles = roles;
      })
    );
  }

  if (permissions.has(PERMISSIONS.ACTIVITY_READ)) {
    tasks.push(
      fetchActivityMetrics().then(({ activityLogs, recentActivities }) => {
        summary.metrics.activityLogs = activityLogs;
        summary.recentActivities = recentActivities;
      })
    );
  }

  if (permissions.has(PERMISSIONS.PAGES_READ)) {
    tasks.push(
      fetchPageMetrics().then((pages) => {
        summary.metrics.pages = pages;
      })
    );
  }

  if (permissions.has(PERMISSIONS.ENQUIRIES_READ)) {
    tasks.push(
      fetchEnquiryMetrics().then((enquiries) => {
        summary.metrics.enquiries = enquiries;
      })
    );
  }

  if (permissions.has(PERMISSIONS.SETTINGS_READ)) {
    tasks.push(
      fetchSettingsMetadata().then((settings) => {
        summary.metrics.settings = settings;
      })
    );
  }

  await Promise.all(tasks);

  return summary;
}
