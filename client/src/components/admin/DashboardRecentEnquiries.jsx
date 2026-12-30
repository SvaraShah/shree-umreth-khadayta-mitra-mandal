import { Link } from 'react-router-dom';
import { Badge } from '../ui/Badge.jsx';
import { Card } from '../ui/Card.jsx';
import { StatusState } from '../ui/StatusState.jsx';
import { formatDashboardTimestamp } from '../../services/dashboardService.js';
import { cn } from '../../utils/cn.js';

const ENQUIRY_BADGE_VARIANT = Object.freeze({
  new: 'burgundy',
  in_review: 'accent',
  resolved: 'default',
  archived: 'outline',
});

/**
 * Displays up to five recent enquiries fetched from GET /api/enquiries (enquiries:read).
 * Renders user-submitted text safely via JSX and never outputs full messages or adminNotes.
 */
export function DashboardRecentEnquiries({
  enquiries,
  isLoading,
  errorMessage,
  onRetry,
  language,
  isGujarati,
  t,
}) {
  return (
    <Card
      as="section"
      aria-labelledby="dashboard-recent-enquiries-heading"
      variant="default"
      padding="md"
      className="space-y-4 rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-bronze/20 pb-4">
        <div>
          <h2
            id="dashboard-recent-enquiries-heading"
            className={cn(
              'font-heading text-xl font-semibold text-burgundy-dark',
              isGujarati && 'font-gujarati-heading'
            )}
          >
            {t('adminPortal.dashboard.recentEnquiries.heading')}
          </h2>
          <p
            className={cn(
              'mt-1 text-xs leading-relaxed text-charcoal/75 sm:text-sm',
              isGujarati && 'font-gujarati-body'
            )}
          >
            {t('adminPortal.dashboard.recentEnquiries.subtitle')}
          </p>
        </div>

        <Link
          to="/admin/enquiries"
          className={cn(
            'inline-flex items-center rounded-sm border border-bronze/40 bg-ivory px-3 py-1.5 text-xs font-medium text-burgundy-dark transition-colors hover:border-burgundy hover:bg-sandstone/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy',
            isGujarati && 'font-gujarati-body'
          )}
        >
          {t('adminPortal.dashboard.recentEnquiries.viewAllLabel')}
        </Link>
      </div>

      {isLoading ? (
        <StatusState
          variant="loading"
          title={t('adminPortal.dashboard.loadingTitle')}
          lang={language}
          className="rounded-sm border-bronze/25 bg-sandstone/25 p-5 sm:p-5"
        />
      ) : errorMessage ? (
        <StatusState
          variant="error"
          title={t('adminPortal.dashboard.recentEnquiries.errorTitle')}
          message={
            errorMessage ||
            t('adminPortal.dashboard.recentEnquiries.errorMessage')
          }
          actionLabel={t('adminPortal.dashboard.retryLabel')}
          onAction={onRetry}
          lang={language}
          className="rounded-sm border-bronze/40 bg-ivory p-5 sm:p-5"
        />
      ) : !Array.isArray(enquiries) || enquiries.length === 0 ? (
        <StatusState
          variant="empty"
          title={t('adminPortal.dashboard.recentEnquiries.emptyTitle')}
          message={t('adminPortal.dashboard.recentEnquiries.emptyMessage')}
          lang={language}
          className="rounded-sm border-bronze/25 bg-sandstone/25 p-5 sm:p-5"
        />
      ) : (
        <ul className="divide-y divide-bronze/20">
          {enquiries.slice(0, 5).map((item) => {
            const statusKey = ENQUIRY_BADGE_VARIANT[item.status]
              ? item.status
              : 'new';
            const formattedDate = formatDashboardTimestamp(
              item.createdAt,
              language
            );

            return (
              <li key={item.id} className="py-3.5 first:pt-1 last:pb-1">
                <Link
                  to={`/admin/enquiries/${item.id}`}
                  className="group block rounded-sm p-2 -mx-2 transition-colors hover:bg-sandstone/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p
                      className={cn(
                        'font-medium text-charcoal group-hover:text-burgundy-dark',
                        isGujarati && 'font-gujarati-body'
                      )}
                    >
                      {item.subject}
                    </p>
                    <Badge
                      variant={ENQUIRY_BADGE_VARIANT[statusKey]}
                      lang={language}
                    >
                      {t(
                        `adminPortal.dashboard.enquirySummary.statuses.${statusKey}`
                      )}
                    </Badge>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-charcoal/75">
                    <span>
                      {t('adminPortal.dashboard.recentEnquiries.submittedByLabel')}
                      : <strong className="font-medium text-charcoal">{item.fullName}</strong>
                    </span>
                    {formattedDate && (
                      <span>
                        {t(
                          'adminPortal.dashboard.recentEnquiries.submittedOnLabel'
                        )}
                        : {formattedDate}
                      </span>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
