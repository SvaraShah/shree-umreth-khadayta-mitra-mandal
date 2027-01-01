import { Link } from 'react-router-dom';
import { Card } from '../ui/Card.jsx';
import { ADMIN_PERMISSIONS } from '../../constants/rbac.js';
import { cn } from '../../utils/cn.js';

/**
 * Renders quick-navigation cards strictly gated by the authenticated admin's permissions.
 */
export function DashboardQuickActions({
  hasPermission,
  isGujarati,
  t,
  toLocalizedPath,
}) {
  const actions = [];

  if (hasPermission(ADMIN_PERMISSIONS.PAGES_READ)) {
    actions.push({
      key: 'pages',
      to: '/admin/pages',
      label: t('adminPortal.dashboard.quickActions.items.pages.label'),
      desc: t('adminPortal.dashboard.quickActions.items.pages.desc'),
    });
  }

  if (hasPermission(ADMIN_PERMISSIONS.PAGES_MANAGE)) {
    actions.push({
      key: 'pagesNew',
      to: '/admin/pages/new',
      label: t('adminPortal.dashboard.quickActions.items.pagesNew.label'),
      desc: t('adminPortal.dashboard.quickActions.items.pagesNew.desc'),
    });
  }

  if (hasPermission(ADMIN_PERMISSIONS.ENQUIRIES_READ)) {
    actions.push({
      key: 'enquiries',
      to: '/admin/enquiries',
      label: t('adminPortal.dashboard.quickActions.items.enquiries.label'),
      desc: t('adminPortal.dashboard.quickActions.items.enquiries.desc'),
    });
  }

  if (hasPermission(ADMIN_PERMISSIONS.SETTINGS_READ)) {
    actions.push({
      key: 'settings',
      to: '/admin/settings',
      label: t('adminPortal.dashboard.quickActions.items.settings.label'),
      desc: t('adminPortal.dashboard.quickActions.items.settings.desc'),
    });
  }

  if (hasPermission(ADMIN_PERMISSIONS.MEDIA_READ)) {
    actions.push({
      key: 'media',
      to: '/admin/media',
      label: t('adminPortal.dashboard.quickActions.items.media.label'),
      desc: t('adminPortal.dashboard.quickActions.items.media.desc'),
    });
  }

  if (hasPermission(ADMIN_PERMISSIONS.PRESIDENTS_MANAGE)) {
    actions.push({
      key: 'presidents',
      to: '/admin/presidents',
      label: t('adminPortal.dashboard.quickActions.items.presidents.label'),
      desc: t('adminPortal.dashboard.quickActions.items.presidents.desc'),
    });
  }

  if (hasPermission(ADMIN_PERMISSIONS.COMMITTEE_MANAGE)) {
    actions.push({
      key: 'committee',
      to: '/admin/committee',
      label: t('adminPortal.dashboard.quickActions.items.committee.label'),
      desc: t('adminPortal.dashboard.quickActions.items.committee.desc'),
    });
  }

  if (hasPermission(ADMIN_PERMISSIONS.GALLERY_MANAGE)) {
    actions.push({
      key: 'gallery',
      to: '/admin/gallery',
      label: t('adminPortal.dashboard.quickActions.items.gallery.label'),
      desc: t('adminPortal.dashboard.quickActions.items.gallery.desc'),
    });
  }

  if (hasPermission(ADMIN_PERMISSIONS.EVENTS_MANAGE)) {
    actions.push({
      key: 'events',
      to: '/admin/events',
      label: t('adminPortal.dashboard.quickActions.items.events.label'),
      desc: t('adminPortal.dashboard.quickActions.items.events.desc'),
    });
  }

  if (hasPermission(ADMIN_PERMISSIONS.ANNOUNCEMENTS_MANAGE)) {
    actions.push({
      key: 'announcements',
      to: '/admin/announcements',
      label: t('adminPortal.dashboard.quickActions.items.announcements.label'),
      desc: t('adminPortal.dashboard.quickActions.items.announcements.desc'),
    });
  }

  if (hasPermission(ADMIN_PERMISSIONS.ADMINS_MANAGE)) {
    actions.push({
      key: 'admins',
      to: '/admin/admins',
      label: t('adminPortal.dashboard.quickActions.items.admins.label'),
      desc: t('adminPortal.dashboard.quickActions.items.admins.desc'),
    });
  }

  if (hasPermission(ADMIN_PERMISSIONS.ACTIVITY_READ)) {
    actions.push({
      key: 'activityLogs',
      to: '/admin/activity-logs',
      label: t('adminPortal.dashboard.quickActions.items.activityLogs.label'),
      desc: t('adminPortal.dashboard.quickActions.items.activityLogs.desc'),
    });
  }

  actions.push(
    {
      key: 'account',
      to: '/admin/account',
      label: t('adminPortal.dashboard.quickActions.items.account.label'),
      desc: t('adminPortal.dashboard.quickActions.items.account.desc'),
    },
    {
      key: 'publicWebsite',
      to: toLocalizedPath(''),
      label: t('adminPortal.dashboard.quickActions.items.publicWebsite.label'),
      desc: t('adminPortal.dashboard.quickActions.items.publicWebsite.desc'),
    }
  );

  return (
    <Card
      as="section"
      aria-labelledby="dashboard-quick-actions-heading"
      variant="default"
      padding="md"
      className="space-y-4 rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
    >
      <div className="border-b border-bronze/20 pb-4">
        <h2
          id="dashboard-quick-actions-heading"
          className={cn(
            'font-heading text-xl font-semibold text-burgundy-dark',
            isGujarati && 'font-gujarati-heading'
          )}
        >
          {t('adminPortal.dashboard.quickActions.heading')}
        </h2>
        <p
          className={cn(
            'mt-1 text-xs leading-relaxed text-charcoal/75 sm:text-sm',
            isGujarati && 'font-gujarati-body'
          )}
        >
          {t('adminPortal.dashboard.quickActions.subtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {actions.map((action) => (
          <Link
            key={action.key}
            to={action.to}
            className="group flex flex-col justify-between rounded-sm border border-bronze/30 bg-ivory p-4 transition-colors hover:border-burgundy hover:bg-sandstone/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
          >
            <div>
              <p
                className={cn(
                  'font-medium text-burgundy-dark group-hover:text-burgundy',
                  isGujarati && 'font-gujarati-body'
                )}
              >
                {action.label}
              </p>
              <p
                className={cn(
                  'mt-1 text-xs leading-relaxed text-charcoal/75',
                  isGujarati && 'font-gujarati-body'
                )}
              >
                {action.desc}
              </p>
            </div>
            <span
              aria-hidden="true"
              className="mt-3 text-xs font-semibold text-bronze group-hover:text-burgundy"
            >
              →
            </span>
          </Link>
        ))}
      </div>
    </Card>
  );
}
