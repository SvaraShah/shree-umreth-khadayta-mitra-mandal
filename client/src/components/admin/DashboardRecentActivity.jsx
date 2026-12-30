import { Link } from 'react-router-dom';
import { Badge } from '../ui/Badge.jsx';
import { Card } from '../ui/Card.jsx';
import { StatusState } from '../ui/StatusState.jsx';
import { formatDashboardTimestamp } from '../../services/dashboardService.js';
import { cn } from '../../utils/cn.js';

/**
 * Displays up to five recent sanitized administrative activity logs from summary.recentActivities
 * (strictly gated on activity:read).
 */
export function DashboardRecentActivity({
  activities,
  language,
  isGujarati,
  t,
}) {
  return (
    <Card
      as="section"
      aria-labelledby="dashboard-recent-activity-heading"
      variant="default"
      padding="md"
      className="space-y-4 rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-bronze/20 pb-4">
        <div>
          <h2
            id="dashboard-recent-activity-heading"
            className={cn(
              'font-heading text-xl font-semibold text-burgundy-dark',
              isGujarati && 'font-gujarati-heading'
            )}
          >
            {t('adminPortal.dashboard.recentActivity.heading')}
          </h2>
          <p
            className={cn(
              'mt-1 text-xs leading-relaxed text-charcoal/75 sm:text-sm',
              isGujarati && 'font-gujarati-body'
            )}
          >
            {t('adminPortal.dashboard.recentActivity.subtitle')}
          </p>
        </div>

        <Link
          to="/admin/activity-logs"
          className={cn(
            'inline-flex items-center rounded-sm border border-bronze/40 bg-ivory px-3 py-1.5 text-xs font-medium text-burgundy-dark transition-colors hover:border-burgundy hover:bg-sandstone/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy',
            isGujarati && 'font-gujarati-body'
          )}
        >
          {t('adminPortal.dashboard.recentActivity.viewAllLabel')}
        </Link>
      </div>

      {!Array.isArray(activities) || activities.length === 0 ? (
        <StatusState
          variant="empty"
          title={t('adminPortal.dashboard.recentActivity.emptyTitle')}
          message={t('adminPortal.dashboard.recentActivity.emptyMessage')}
          lang={language}
          className="rounded-sm border-bronze/25 bg-sandstone/25 p-5 sm:p-5"
        />
      ) : (
        <ul className="divide-y divide-bronze/20">
          {activities.slice(0, 5).map((entry) => {
            const formattedDate = formatDashboardTimestamp(
              entry.createdAt,
              language
            );
            const actorLabel =
              entry.actorEmail ||
              entry.actorRole ||
              t('adminPortal.dashboard.recentActivity.systemActorLabel');

            return (
              <li
                key={entry.id}
                className="space-y-1.5 py-3.5 first:pt-1 last:pb-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="default">{entry.action}</Badge>
                    {entry.resourceType && (
                      <Badge variant="outline">
                        {t('adminPortal.dashboard.recentActivity.resourceLabel')}:{' '}
                        {entry.resourceType}
                      </Badge>
                    )}
                  </div>
                  {formattedDate && (
                    <span className="text-xs text-charcoal/70">
                      {formattedDate}
                    </span>
                  )}
                </div>

                <p className="text-sm leading-relaxed text-charcoal">
                  {entry.summary}
                </p>

                <p className="text-xs text-charcoal/75">{actorLabel}</p>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
