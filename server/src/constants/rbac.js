export const SYSTEM_ROLES = Object.freeze({
  SUPER_ADMIN: 'super_admin',
  CONTENT_ADMIN: 'content_admin',
  EVENTS_GALLERY_ADMIN: 'events_gallery_admin',
});

export const PERMISSIONS = Object.freeze({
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

export const FUTURE_PERMISSIONS = Object.freeze({});

export const ALL_PHASE3_PERMISSIONS = Object.freeze(Object.values(PERMISSIONS));

export const ROLE_DEFINITIONS = Object.freeze([
  {
    name: SYSTEM_ROLES.SUPER_ADMIN,
    displayName: {
      en: 'Super Admin',
      gu: 'સુપર એડમિન',
    },
    description: {
      en: 'Full administrative control over administrator accounts, system roles, activity logs, website settings, pages, and contact enquiries.',
      gu: 'એડમિન ખાતા, સિસ્ટમ ભૂમિકાઓ, પ્રવૃત્તિ નોંધ, વેબસાઇટ સેટિંગ્સ, પૃષ્ઠો અને સંપર્ક પૂછપરછ પર સંપૂર્ણ વહીવટી નિયંત્રણ.',
    },
    permissions: ALL_PHASE3_PERMISSIONS,
    isSystem: true,
  },
  {
    name: SYSTEM_ROLES.CONTENT_ADMIN,
    displayName: {
      en: 'Content Admin',
      gu: 'કન્ટેન્ટ એડમિન',
    },
    description: {
      en: 'Manages About Us content and contact enquiries within authorized scope.',
      gu: 'અધિકૃત મર્યાદામાં અમારા વિશેની માહિતી અને સંપર્ક પૂછપરછનું સંચાલન કરે છે.',
    },
    permissions: [
      PERMISSIONS.DASHBOARD_VIEW,
      PERMISSIONS.PAGES_READ,
      PERMISSIONS.PAGES_MANAGE,
      PERMISSIONS.MEDIA_READ,
      PERMISSIONS.MEDIA_MANAGE,
      PERMISSIONS.ENQUIRIES_READ,
      PERMISSIONS.ENQUIRIES_MANAGE,
      PERMISSIONS.PRESIDENTS_MANAGE,
      PERMISSIONS.COMMITTEE_MANAGE,
      PERMISSIONS.EVENTS_MANAGE,
      PERMISSIONS.GALLERY_MANAGE,
      PERMISSIONS.ANNOUNCEMENTS_MANAGE,
    ],
    isSystem: true,
  },
  {
    name: SYSTEM_ROLES.EVENTS_GALLERY_ADMIN,
    displayName: {
      en: 'Events & Gallery Admin',
      gu: 'કાર્યક્રમ અને ગેલેરી એડમિન',
    },
    description: {
      en: 'Manages events, gallery albums, and community photographs within authorized scope.',
      gu: 'અધિકૃત મર્યાદામાં કાર્યક્રમો, ગેલેરી આલ્બમ્સ અને સામાજિક તસવીરોનું સંચાલન કરે છે.',
    },
    permissions: [
      PERMISSIONS.DASHBOARD_VIEW,
      PERMISSIONS.MEDIA_READ,
      PERMISSIONS.MEDIA_MANAGE,
      PERMISSIONS.EVENTS_MANAGE,
      PERMISSIONS.GALLERY_MANAGE,
    ],
    isSystem: true,
  },
]);
