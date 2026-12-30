import { Badge } from '../ui/Badge.jsx';
import { Card } from '../ui/Card.jsx';
import { StatusState } from '../ui/StatusState.jsx';
import { cn } from '../../utils/cn.js';

const STATUS_BAR_STYLES = Object.freeze([
  { key: 'new', barClass: 'bg-burgundy' },
  { key: 'in_review', barClass: 'bg-bronze' },
  { key: 'resolved', barClass: 'bg-charcoal' },
  { key: 'archived', barClass: 'bg-charcoal/45' },
]);

/**
 * Renders real enquiry status counts using restrained CSS proportional bars.
 * Safely handles zero totals without division-by-zero or external chart libraries.
 */
export function DashboardEnquirySummary({
  enquiriesMetrics,
  language,
  isGujarati,
  t,
}) {
  if (!enquiriesMetrics) {
    return null;
  }

  const total = Number(enquiriesMetrics.total || 0);
  const unassigned = Number(enquiriesMetrics.unassigned || 0);
  const byStatus = enquiriesMetrics.byStatus || {};

  return (
    <Card
      as="section"
      aria-labelledby="dashboard-enquiry-summary-heading"
      variant="default"
      padding="md"
      className="space-y-5 rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-bronze/20 pb-4">
        <div>
          <h2
            id="dashboard-enquiry-summary-heading"
            className={cn(
              'font-heading text-xl font-semibold text-burgundy-dark',
              isGujarati && 'font-gujarati-heading'
            )}
          >
            {t('adminPortal.dashboard.enquirySummary.heading')}
          </h2>
          <p
            className={cn(
              'mt-1 text-xs leading-relaxed text-charcoal/75 sm:text-sm',
              isGujarati && 'font-gujarati-body'
            )}
          >
            {t('adminPortal.dashboard.enquirySummary.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default" lang={language}>
            {t('adminPortal.dashboard.enquirySummary.totalRecorded')}: {total}
          </Badge>
          <Badge variant="accent" lang={language}>
            {t('adminPortal.dashboard.enquirySummary.unassignedBadge')}:{' '}
            {unassigned}
          </Badge>
        </div>
      </div>

      {total <= 0 ? (
        <StatusState
          variant="empty"
          title={t('adminPortal.dashboard.enquirySummary.emptyTitle')}
          message={t('adminPortal.dashboard.enquirySummary.emptyMessage')}
          lang={language}
          className="rounded-sm border-bronze/25 bg-sandstone/25 p-5 sm:p-5"
        />
      ) : (
        <ul className="space-y-4">
          {STATUS_BAR_STYLES.map(({ key, barClass }) => {
            const count = Number(byStatus[key] || 0);
            const percentage =
              total > 0 ? Math.round((count / total) * 100) : 0;
            const statusLabel = t(
              `adminPortal.dashboard.enquirySummary.statuses.${key}`
            );

            return (
              <li key={key} className="space-y-1.5">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span
                    className={cn(
                      'font-medium text-charcoal',
                      isGujarati && 'font-gujarati-body'
                    )}
                  >
                    {statusLabel}
                  </span>
                  <span className="text-xs font-medium text-charcoal/80">
                    <strong className="text-charcoal">{count}</strong> (
                    {percentage}% {t('adminPortal.dashboard.enquirySummary.ofTotalLabel')})
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-label={statusLabel}
                  aria-valuemin={0}
                  aria-valuemax={total}
                  aria-valuenow={count}
                  className="h-2.5 w-full overflow-hidden rounded-sm border border-bronze/25 bg-sandstone/50"
                >
                  <div
                    className={cn('h-full transition-all duration-200', barClass)}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
