import { ADMIN_PERMISSIONS } from '../constants/rbac.js';

export const ADMIN_NAV_ITEMS = Object.freeze([
  {
    key: 'dashboard',
    path: '/admin/dashboard',
    end: true,
    labelKey: 'adminPortal.nav.dashboard',
    requiredPermissions: [ADMIN_PERMISSIONS.DASHBOARD_VIEW],
  },
  {
    key: 'pages',
    path: '/admin/pages',
    end: false,
    labelKey: 'adminPortal.nav.pages',
    requiredPermissions: [ADMIN_PERMISSIONS.PAGES_READ],
  },
  {
    key: 'media',
    path: '/admin/media',
    end: true,
    labelKey: 'adminPortal.nav.media',
    requiredPermissions: [ADMIN_PERMISSIONS.MEDIA_READ],
  },
  {
    key: 'presidents',
    path: '/admin/presidents',
    end: true,
    labelKey: 'adminPortal.nav.presidents',
    requiredPermissions: [ADMIN_PERMISSIONS.PRESIDENTS_MANAGE],
  },
  {
    key: 'committee',
    path: '/admin/committee',
    end: true,
    labelKey: 'adminPortal.nav.committee',
    requiredPermissions: [ADMIN_PERMISSIONS.COMMITTEE_MANAGE],
  },
  {
    key: 'gallery',
    path: '/admin/gallery',
    end: true,
    labelKey: 'adminPortal.nav.gallery',
    requiredPermissions: [ADMIN_PERMISSIONS.GALLERY_MANAGE],
  },
  {
    key: 'events',
    path: '/admin/events',
    end: true,
    labelKey: 'adminPortal.nav.events',
    requiredPermissions: [ADMIN_PERMISSIONS.EVENTS_MANAGE],
  },
  {
    key: 'announcements',
    path: '/admin/announcements',
    end: true,
    labelKey: 'adminPortal.nav.announcements',
    requiredPermissions: [ADMIN_PERMISSIONS.ANNOUNCEMENTS_MANAGE],
  },
  {
    key: 'enquiries',
    path: '/admin/enquiries',
    end: false,
    labelKey: 'adminPortal.nav.enquiries',
    requiredPermissions: [ADMIN_PERMISSIONS.ENQUIRIES_READ],
  },
  {
    key: 'settings',
    path: '/admin/settings',
    end: true,
    labelKey: 'adminPortal.nav.settings',
    requiredPermissions: [ADMIN_PERMISSIONS.SETTINGS_READ],
  },
  {
    key: 'admins',
    path: '/admin/admins',
    end: true,
    labelKey: 'adminPortal.nav.admins',
    requiredPermissions: [ADMIN_PERMISSIONS.ADMINS_MANAGE],
  },
  {
    key: 'activityLogs',
    path: '/admin/activity-logs',
    end: true,
    labelKey: 'adminPortal.nav.activityLogs',
    requiredPermissions: [ADMIN_PERMISSIONS.ACTIVITY_READ],
  },
  {
    key: 'account',
    path: '/admin/account',
    end: true,
    labelKey: 'adminPortal.nav.account',
    requiredPermissions: [],
  },
]);

export function canAccessNavItem(item, hasPermission) {
  if (!item || typeof hasPermission !== 'function') {
    return false;
  }
  const required = item.requiredPermissions || [];
  return required.every((perm) => hasPermission(perm));
}

export function getAuthorizedAdminNavItems(hasPermission) {
  return ADMIN_NAV_ITEMS.filter((item) => canAccessNavItem(item, hasPermission));
}

const SEGMENT_LABEL_KEYS = Object.freeze({
  admin: 'adminPortal.breadcrumbs.adminRoot',
  dashboard: 'adminPortal.nav.dashboard',
  pages: 'adminPortal.nav.pages',
  media: 'adminPortal.nav.media',
  presidents: 'adminPortal.nav.presidents',
  committee: 'adminPortal.nav.committee',
  gallery: 'adminPortal.nav.gallery',
  events: 'adminPortal.nav.events',
  announcements: 'adminPortal.nav.announcements',
  settings: 'adminPortal.nav.settings',
  enquiries: 'adminPortal.nav.enquiries',
  admins: 'adminPortal.nav.admins',
  'activity-logs': 'adminPortal.nav.activityLogs',
  account: 'adminPortal.nav.account',
  new: 'adminPortal.breadcrumbs.newPage',
});

/**
 * Resolves semantic breadcrumb entries from an authenticated /admin/* pathname.
 */
export function buildAdminBreadcrumbs(pathname = '/admin/dashboard', t) {
  const cleanPath = String(pathname || '/admin/dashboard')
    .split('?')[0]
    .split('#')[0]
    .replace(/\/+$/, '');

  const segments = cleanPath.split('/').filter(Boolean);
  if (segments[0] !== 'admin') {
    return [];
  }

  const crumbs = [
    {
      key: 'admin',
      label: t('adminPortal.breadcrumbs.adminRoot'),
      to: '/admin/dashboard',
    },
  ];

  let accumulated = '/admin';
  for (let i = 1; i < segments.length; i += 1) {
    const segment = segments[i];
    accumulated += `/${segment}`;

    let label;
    if (SEGMENT_LABEL_KEYS[segment]) {
      label = t(SEGMENT_LABEL_KEYS[segment]);
    } else if (segments[i - 1] === 'pages') {
      label = t('adminPortal.breadcrumbs.pageDetail');
    } else if (segments[i - 1] === 'enquiries') {
      label = t('adminPortal.breadcrumbs.enquiryDetail');
    } else {
      label = t('adminPortal.breadcrumbs.unknown');
    }

    crumbs.push({
      key: `${segment}-${i}`,
      label,
      to: i === segments.length - 1 ? null : accumulated,
    });
  }

  return crumbs;
}
