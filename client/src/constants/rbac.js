export const ADMIN_ROLES = Object.freeze({
  SUPER_ADMIN: 'super_admin',
  CONTENT_ADMIN: 'content_admin',
  EVENTS_GALLERY_ADMIN: 'events_gallery_admin',
});

/**
 * Exact backend Phase 3 permission identifiers from server/src/constants/rbac.js.
 * UI permission checks use these for navigation visibility and route convenience;
 * backend authorization middleware remains authoritative.
 */
export const ADMIN_PERMISSIONS = Object.freeze({
  DASHBOARD_VIEW: 'dashboard:view',
  SETTINGS_READ: 'settings:read',
  SETTINGS_MANAGE: 'settings:manage',
  PAGES_READ: 'pages:read',
  PAGES_MANAGE: 'pages:manage',
  MEDIA_READ: 'media:read',
  MEDIA_MANAGE: 'media:manage',
  ENQUIRIES_READ: 'enquiries:read',
  ENQUIRIES_MANAGE: 'enquiries:manage',
  PRESIDENTS_MANAGE: 'presidents:manage',
  COMMITTEE_MANAGE: 'committee:manage',
  EVENTS_MANAGE: 'events:manage',
  GALLERY_MANAGE: 'gallery:manage',
  ANNOUNCEMENTS_MANAGE: 'announcements:manage',
  ADMINS_MANAGE: 'admins:manage',
  ROLES_READ: 'roles:read',
  ACTIVITY_READ: 'activity:read',
});
