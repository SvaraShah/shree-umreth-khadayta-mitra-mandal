import { PERMISSIONS, SYSTEM_ROLES } from '../constants/rbac.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { Admin } from '../models/Admin.js';
import { Announcement } from '../models/Announcement.js';
import { CommitteeMembership } from '../models/CommitteeMembership.js';
import { CommitteeTerm } from '../models/CommitteeTerm.js';
import { Enquiry, ENQUIRY_STATUSES } from '../models/Enquiry.js';
import { Event } from '../models/Event.js';
import { GalleryAlbum } from '../models/GalleryAlbum.js';
import { GalleryImage } from '../models/GalleryImage.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { Page, PAGE_STATUSES } from '../models/Page.js';
import { Person } from '../models/Person.js';
import { PresidentTenure } from '../models/PresidentTenure.js';
import { Role } from '../models/Role.js';
import { Setting } from '../models/Setting.js';
import { serializeActivityLog } from './activityLogService.js';

const UNAVAILABLE_MODULES_BY_ROLE = Object.freeze({
  [SYSTEM_ROLES.SUPER_ADMIN]: [],
  [SYSTEM_ROLES.CONTENT_ADMIN]: [],
  [SYSTEM_ROLES.EVENTS_GALLERY_ADMIN]: [],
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

  if (permissions.has(PERMISSIONS.MEDIA_READ)) {
    tasks.push(
      MediaAsset.countDocuments().then((total) => {
        summary.metrics.media = { total };
      })
    );
  }

  if (permissions.has(PERMISSIONS.PRESIDENTS_MANAGE)) {
    tasks.push(
      Promise.all([
        Person.countDocuments(),
        PresidentTenure.countDocuments(),
        PresidentTenure.countDocuments({ status: PAGE_STATUSES[1] }),
      ]).then(([persons, tenures, publishedTenures]) => {
        summary.metrics.presidents = { persons, tenures, publishedTenures };
      })
    );
  }

  if (permissions.has(PERMISSIONS.COMMITTEE_MANAGE)) {
    tasks.push(
      Promise.all([
        CommitteeTerm.countDocuments(),
        CommitteeMembership.countDocuments(),
        CommitteeMembership.countDocuments({ status: PAGE_STATUSES[1] }),
      ]).then(([terms, memberships, publishedMemberships]) => {
        summary.metrics.committee = { terms, memberships, publishedMemberships };
      })
    );
  }

  if (permissions.has(PERMISSIONS.GALLERY_MANAGE)) {
    tasks.push(
      Promise.all([
        GalleryAlbum.countDocuments(),
        GalleryAlbum.countDocuments({ status: PAGE_STATUSES[1] }),
        GalleryImage.countDocuments(),
      ]).then(([albums, publishedAlbums, images]) => {
        summary.metrics.gallery = { albums, publishedAlbums, images };
      })
    );
  }

  if (permissions.has(PERMISSIONS.EVENTS_MANAGE)) {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    tasks.push(
      Promise.all([
        Event.countDocuments(),
        Event.countDocuments({ status: PAGE_STATUSES[1] }),
        Event.countDocuments({
          status: PAGE_STATUSES[1],
          eventDate: { $gte: startOfToday },
        }),
      ]).then(([total, published, upcoming]) => {
        summary.metrics.events = { total, published, upcoming };
      })
    );
  }

  if (permissions.has(PERMISSIONS.ANNOUNCEMENTS_MANAGE)) {
    tasks.push(
      Promise.all([
        Announcement.countDocuments(),
        Announcement.countDocuments({ status: PAGE_STATUSES[1] }),
      ]).then(([total, published]) => {
        summary.metrics.announcements = { total, published };
      })
    );
  }

  await Promise.all(tasks);

  return summary;
}
