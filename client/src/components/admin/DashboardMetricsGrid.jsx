import { Badge } from '../ui/Badge.jsx';
import { Card } from '../ui/Card.jsx';
import { ADMIN_PERMISSIONS } from '../../constants/rbac.js';
import { formatDashboardTimestamp } from '../../services/dashboardService.js';
import { cn } from '../../utils/cn.js';

/**
 * Displays permission-gated KPI summary cards backed strictly by GET /api/dashboard/summary.
 */
export function DashboardMetricsGrid({
  metrics,
  hasPermission,
  language,
  isGujarati,
  t,
}) {
  if (!metrics || typeof metrics !== 'object') {
    return null;
  }

  const showPages =
    hasPermission(ADMIN_PERMISSIONS.PAGES_READ) && Boolean(metrics.pages);
  const showEnquiries =
    hasPermission(ADMIN_PERMISSIONS.ENQUIRIES_READ) &&
    Boolean(metrics.enquiries);
  const showAdmins =
    hasPermission(ADMIN_PERMISSIONS.ADMINS_MANAGE) && Boolean(metrics.admins);
  const showRoles =
    hasPermission(ADMIN_PERMISSIONS.ROLES_READ) && Boolean(metrics.roles);
  const showSettings =
    hasPermission(ADMIN_PERMISSIONS.SETTINGS_READ) && Boolean(metrics.settings);
  const showActivity =
    hasPermission(ADMIN_PERMISSIONS.ACTIVITY_READ) &&
    Boolean(metrics.activityLogs);
  const showMedia =
    hasPermission(ADMIN_PERMISSIONS.MEDIA_READ) && Boolean(metrics.media);
  const showPresidents =
    hasPermission(ADMIN_PERMISSIONS.PRESIDENTS_MANAGE) &&
    Boolean(metrics.presidents);
  const showCommittee =
    hasPermission(ADMIN_PERMISSIONS.COMMITTEE_MANAGE) &&
    Boolean(metrics.committee);
  const showGallery =
    hasPermission(ADMIN_PERMISSIONS.GALLERY_MANAGE) && Boolean(metrics.gallery);
  const showEvents =
    hasPermission(ADMIN_PERMISSIONS.EVENTS_MANAGE) && Boolean(metrics.events);
  const showAnnouncements =
    hasPermission(ADMIN_PERMISSIONS.ANNOUNCEMENTS_MANAGE) &&
    Boolean(metrics.announcements);

  if (
    !showPages &&
    !showEnquiries &&
    !showAdmins &&
    !showSettings &&
    !showActivity &&
    !showMedia &&
    !showPresidents &&
    !showCommittee &&
    !showGallery &&
    !showEvents &&
    !showAnnouncements
  ) {
    return null;
  }

  const roleEntries = showAdmins
    ? Object.entries(metrics.admins.byRole || {})
    : [];

  const settingsLastUpdated = showSettings
    ? formatDashboardTimestamp(metrics.settings.lastUpdatedAt, language)
    : null;

  return (
    <section aria-labelledby="dashboard-metrics-heading" className="space-y-4">
      <h2
        id="dashboard-metrics-heading"
        className={cn(
          'font-heading text-2xl font-semibold text-burgundy-dark',
          isGujarati && 'font-gujarati-heading'
        )}
      >
        {t('adminPortal.dashboard.metricsHeading')}
      </h2>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {showPages && (
          <Card
            variant="default"
            padding="md"
            className="flex flex-col justify-between space-y-4 rounded-sm border-bronze/30 border-t-3 border-t-burgundy bg-ivory-surface heritage-card-shadow"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3
                  className={cn(
                    'font-heading text-xl font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('adminPortal.dashboard.metricsCards.pages.title')}
                </h3>
                <Badge variant="default" lang={language}>
                  {t('adminPortal.dashboard.metricsCards.pages.totalLabel')}
                </Badge>
              </div>
              <p className="mt-2 font-heading text-4xl font-semibold text-burgundy-dark">
                {metrics.pages.total ?? 0}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-bronze/20 pt-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-charcoal/75">
                  {t('adminPortal.dashboard.metricsCards.pages.published')}
                </dt>
                <dd className="font-semibold text-charcoal">
                  {metrics.pages.published ?? 0}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-charcoal/75">
                  {t('adminPortal.dashboard.metricsCards.pages.draft')}
                </dt>
                <dd className="font-semibold text-charcoal">
                  {metrics.pages.draft ?? 0}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-charcoal/75">
                  {t('adminPortal.dashboard.metricsCards.pages.unpublished')}
                </dt>
                <dd className="font-semibold text-charcoal">
                  {metrics.pages.unpublished ?? 0}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-charcoal/75">
                  {t('adminPortal.dashboard.metricsCards.pages.archived')}
                </dt>
                <dd className="font-semibold text-charcoal">
                  {metrics.pages.archived ?? 0}
                </dd>
              </div>
            </dl>
          </Card>
        )}

        {showEnquiries && (
          <Card
            variant="default"
            padding="md"
            className="flex flex-col justify-between space-y-4 rounded-sm border-bronze/30 border-t-3 border-t-burgundy bg-ivory-surface heritage-card-shadow"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3
                  className={cn(
                    'font-heading text-xl font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('adminPortal.dashboard.metricsCards.enquiries.title')}
                </h3>
                <Badge variant="accent" lang={language}>
                  {t('adminPortal.dashboard.metricsCards.enquiries.totalLabel')}
                </Badge>
              </div>
              <p className="mt-2 font-heading text-4xl font-semibold text-burgundy-dark">
                {metrics.enquiries.total ?? 0}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-4 border-t border-bronze/20 pt-3 text-xs">
              <div>
                <dt className="text-charcoal/75">
                  {t('adminPortal.dashboard.metricsCards.enquiries.pending')}
                </dt>
                <dd className="mt-0.5 text-lg font-semibold text-burgundy-dark">
                  {metrics.enquiries.pending ?? 0}
                </dd>
              </div>
              <div>
                <dt className="text-charcoal/75">
                  {t('adminPortal.dashboard.metricsCards.enquiries.unassigned')}
                </dt>
                <dd className="mt-0.5 text-lg font-semibold text-charcoal">
                  {metrics.enquiries.unassigned ?? 0}
                </dd>
              </div>
            </dl>
          </Card>
        )}

        {showAdmins && (
          <Card
            variant="default"
            padding="md"
            className="flex flex-col justify-between space-y-4 rounded-sm border-bronze/30 border-t-3 border-t-burgundy bg-ivory-surface heritage-card-shadow"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3
                  className={cn(
                    'font-heading text-xl font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('adminPortal.dashboard.metricsCards.admins.title')}
                </h3>
                <Badge variant="default" lang={language}>
                  {t('adminPortal.dashboard.metricsCards.admins.totalLabel')}
                </Badge>
              </div>
              <p className="mt-2 font-heading text-4xl font-semibold text-burgundy-dark">
                {metrics.admins.total ?? 0}
              </p>
            </div>

            <div className="space-y-3 border-t border-bronze/20 pt-3 text-xs">
              <dl className="grid grid-cols-3 gap-2">
                <div>
                  <dt className="text-charcoal/75">
                    {t('adminPortal.dashboard.metricsCards.admins.active')}
                  </dt>
                  <dd className="font-semibold text-charcoal">
                    {metrics.admins.active ?? 0}
                  </dd>
                </div>
                <div>
                  <dt className="text-charcoal/75">
                    {t('adminPortal.dashboard.metricsCards.admins.inactive')}
                  </dt>
                  <dd className="font-semibold text-charcoal">
                    {metrics.admins.inactive ?? 0}
                  </dd>
                </div>
                <div>
                  <dt className="text-charcoal/75">
                    {t(
                      'adminPortal.dashboard.metricsCards.admins.pendingOnboarding'
                    )}
                  </dt>
                  <dd className="font-semibold text-burgundy-dark">
                    {metrics.admins.pendingOnboarding ?? 0}
                  </dd>
                </div>
              </dl>

              {roleEntries.length > 0 && (
                <div className="border-t border-bronze/15 pt-2.5">
                  <p className="mb-1.5 font-medium text-charcoal/75">
                    {t(
                      'adminPortal.dashboard.metricsCards.admins.roleDistributionLabel'
                    )}
                  </p>
                  <ul className="space-y-1">
                    {roleEntries.map(([roleKey, count]) => (
                      <li
                        key={roleKey}
                        className="flex items-center justify-between text-charcoal/85"
                      >
                        <span>
                          {t(`adminPortal.dashboard.roleNames.${roleKey}`)}
                        </span>
                        <span className="font-semibold text-charcoal">
                          {count}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {showRoles && (
                <div className="flex items-center justify-between border-t border-bronze/15 pt-2">
                  <span className="text-charcoal/75">
                    {t(
                      'adminPortal.dashboard.metricsCards.admins.rolesCountLabel'
                    )}
                  </span>
                  <span className="font-semibold text-charcoal">
                    {metrics.roles.total ?? 0}
                  </span>
                </div>
              )}
            </div>
          </Card>
        )}

        {showSettings && (
          <Card
            variant="default"
            padding="md"
            className="flex flex-col justify-between space-y-4 rounded-sm border-bronze/30 border-t-3 border-t-bronze bg-ivory-surface heritage-card-shadow"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3
                  className={cn(
                    'font-heading text-xl font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('adminPortal.dashboard.metricsCards.settings.title')}
                </h3>
                <Badge
                  variant={
                    metrics.settings.initialized ? 'burgundy' : 'outline'
                  }
                  lang={language}
                >
                  {metrics.settings.initialized
                    ? t('adminPortal.dashboard.metricsCards.settings.initialized')
                    : t(
                        'adminPortal.dashboard.metricsCards.settings.notInitialized'
                      )}
                </Badge>
              </div>
              <p className="mt-2 font-heading text-3xl font-semibold text-charcoal">
                v{metrics.settings.version ?? 0}
              </p>
            </div>

            <dl className="space-y-1.5 border-t border-bronze/20 pt-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-charcoal/75">
                  {t('adminPortal.dashboard.metricsCards.settings.versionLabel')}
                </dt>
                <dd className="font-semibold text-charcoal">
                  {metrics.settings.version ?? 0}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-charcoal/75">
                  {t(
                    'adminPortal.dashboard.metricsCards.settings.lastUpdatedLabel'
                  )}
                </dt>
                <dd className="font-medium text-charcoal">
                  {settingsLastUpdated ||
                    t('adminPortal.dashboard.metricsCards.settings.neverUpdated')}
                </dd>
              </div>
            </dl>
          </Card>
        )}

        {showActivity && (
          <Card
            variant="default"
            padding="md"
            className="flex flex-col justify-between space-y-4 rounded-sm border-bronze/30 border-t-3 border-t-bronze bg-ivory-surface heritage-card-shadow"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3
                  className={cn(
                    'font-heading text-xl font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('adminPortal.dashboard.metricsCards.activityLogs.title')}
                </h3>
                <Badge variant="default" lang={language}>
                  {t(
                    'adminPortal.dashboard.metricsCards.activityLogs.totalLabel'
                  )}
                </Badge>
              </div>
              <p className="mt-2 font-heading text-4xl font-semibold text-burgundy-dark">
                {metrics.activityLogs.total ?? 0}
              </p>
            </div>

            <p className="border-t border-bronze/20 pt-3 text-xs text-charcoal/75">
              {t('adminPortal.dashboard.metricsCards.activityLogs.retentionNote')}
            </p>
          </Card>
        )}

        {showPresidents && (
          <Card
            variant="default"
            padding="md"
            className="flex flex-col justify-between space-y-4 rounded-sm border-bronze/30 border-t-3 border-t-burgundy bg-ivory-surface heritage-card-shadow"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3
                  className={cn(
                    'font-heading text-xl font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('adminPortal.dashboard.metricsCards.presidents.title')}
                </h3>
                <Badge variant="default" lang={language}>
                  {t('adminPortal.dashboard.metricsCards.presidents.totalLabel')}
                </Badge>
              </div>
              <p className="mt-2 font-heading text-4xl font-semibold text-burgundy-dark">
                {metrics.presidents.tenures ?? 0}
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 border-t border-bronze/20 pt-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-charcoal/75">
                  {t('adminPortal.dashboard.metricsCards.presidents.profilesLabel')}
                </dt>
                <dd className="font-semibold text-charcoal">
                  {metrics.presidents.persons ?? 0}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-charcoal/75">
                  {t('adminPortal.dashboard.metricsCards.presidents.publishedLabel')}
                </dt>
                <dd className="font-semibold text-charcoal">
                  {metrics.presidents.publishedTenures ?? 0}
                </dd>
              </div>
            </dl>
          </Card>
        )}

        {showCommittee && (
          <Card
            variant="default"
            padding="md"
            className="flex flex-col justify-between space-y-4 rounded-sm border-bronze/30 border-t-3 border-t-bronze bg-ivory-surface heritage-card-shadow"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3
                  className={cn(
                    'font-heading text-xl font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('adminPortal.dashboard.metricsCards.committee.title')}
                </h3>
                <Badge variant="default" lang={language}>
                  {t('adminPortal.dashboard.metricsCards.committee.totalLabel')}
                </Badge>
              </div>
              <p className="mt-2 font-heading text-4xl font-semibold text-burgundy-dark">
                {metrics.committee.memberships ?? 0}
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 border-t border-bronze/20 pt-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-charcoal/75">
                  {t('adminPortal.dashboard.metricsCards.committee.termsLabel')}
                </dt>
                <dd className="font-semibold text-charcoal">
                  {metrics.committee.terms ?? 0}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-charcoal/75">
                  {t('adminPortal.dashboard.metricsCards.committee.publishedLabel')}
                </dt>
                <dd className="font-semibold text-charcoal">
                  {metrics.committee.publishedMemberships ?? 0}
                </dd>
              </div>
            </dl>
          </Card>
        )}

        {showGallery && (
          <Card
            variant="default"
            padding="md"
            className="flex flex-col justify-between space-y-4 rounded-sm border-bronze/30 border-t-3 border-t-burgundy bg-ivory-surface heritage-card-shadow"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3
                  className={cn(
                    'font-heading text-xl font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('adminPortal.dashboard.metricsCards.gallery.title')}
                </h3>
                <Badge variant="default" lang={language}>
                  {t('adminPortal.dashboard.metricsCards.gallery.totalLabel')}
                </Badge>
              </div>
              <p className="mt-2 font-heading text-4xl font-semibold text-burgundy-dark">
                {metrics.gallery.albums ?? 0}
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 border-t border-bronze/20 pt-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-charcoal/75">
                  {t('adminPortal.dashboard.metricsCards.gallery.publishedAlbumsLabel')}
                </dt>
                <dd className="font-semibold text-charcoal">
                  {metrics.gallery.publishedAlbums ?? 0}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-charcoal/75">
                  {t('adminPortal.dashboard.metricsCards.gallery.photosLabel')}
                </dt>
                <dd className="font-semibold text-charcoal">
                  {metrics.gallery.images ?? 0}
                </dd>
              </div>
            </dl>
          </Card>
        )}

        {showEvents && (
          <Card
            variant="default"
            padding="md"
            className="flex flex-col justify-between space-y-4 rounded-sm border-bronze/30 border-t-3 border-t-burgundy bg-ivory-surface heritage-card-shadow"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3
                  className={cn(
                    'font-heading text-xl font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('adminPortal.dashboard.metricsCards.events.title')}
                </h3>
                <Badge variant="default" lang={language}>
                  {t('adminPortal.dashboard.metricsCards.events.totalLabel')}
                </Badge>
              </div>
              <p className="mt-2 font-heading text-4xl font-semibold text-burgundy-dark">
                {metrics.events.total ?? 0}
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 border-t border-bronze/20 pt-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-charcoal/75">
                  {t('adminPortal.dashboard.metricsCards.events.publishedLabel')}
                </dt>
                <dd className="font-semibold text-charcoal">
                  {metrics.events.published ?? 0}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-charcoal/75">
                  {t('adminPortal.dashboard.metricsCards.events.upcomingLabel')}
                </dt>
                <dd className="font-semibold text-charcoal">
                  {metrics.events.upcoming ?? 0}
                </dd>
              </div>
            </dl>
          </Card>
        )}

        {showAnnouncements && (
          <Card
            variant="default"
            padding="md"
            className="flex flex-col justify-between space-y-4 rounded-sm border-bronze/30 border-t-3 border-t-bronze bg-ivory-surface heritage-card-shadow"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3
                  className={cn(
                    'font-heading text-xl font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('adminPortal.dashboard.metricsCards.announcements.title')}
                </h3>
                <Badge variant="default" lang={language}>
                  {t('adminPortal.dashboard.metricsCards.announcements.totalLabel')}
                </Badge>
              </div>
              <p className="mt-2 font-heading text-4xl font-semibold text-burgundy-dark">
                {metrics.announcements.total ?? 0}
              </p>
            </div>
            <dl className="grid grid-cols-1 border-t border-bronze/20 pt-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-charcoal/75">
                  {t('adminPortal.dashboard.metricsCards.announcements.publishedLabel')}
                </dt>
                <dd className="font-semibold text-charcoal">
                  {metrics.announcements.published ?? 0}
                </dd>
              </div>
            </dl>
          </Card>
        )}

        {showMedia && (
          <Card
            variant="default"
            padding="md"
            className="flex flex-col justify-between space-y-4 rounded-sm border-bronze/30 border-t-3 border-t-bronze bg-ivory-surface heritage-card-shadow"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3
                  className={cn(
                    'font-heading text-xl font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('adminPortal.dashboard.metricsCards.media.title')}
                </h3>
                <Badge variant="default" lang={language}>
                  {t('adminPortal.dashboard.metricsCards.media.totalLabel')}
                </Badge>
              </div>
              <p className="mt-2 font-heading text-4xl font-semibold text-burgundy-dark">
                {metrics.media.total ?? 0}
              </p>
            </div>
          </Card>
        )}
      </div>
    </section>
  );
}
