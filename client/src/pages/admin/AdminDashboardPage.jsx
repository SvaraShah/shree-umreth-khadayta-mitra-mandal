import { useCallback, useEffect, useRef, useState } from 'react';
import { DashboardEnquirySummary } from '../../components/admin/DashboardEnquirySummary.jsx';
import { DashboardMetricsGrid } from '../../components/admin/DashboardMetricsGrid.jsx';
import { DashboardQuickActions } from '../../components/admin/DashboardQuickActions.jsx';
import { DashboardRecentActivity } from '../../components/admin/DashboardRecentActivity.jsx';
import { DashboardRecentEnquiries } from '../../components/admin/DashboardRecentEnquiries.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { ADMIN_PERMISSIONS, ADMIN_ROLES } from '../../constants/rbac.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  fetchDashboardSummary,
  formatDashboardTimestamp,
  isRequestCanceled,
} from '../../services/dashboardService.js';
import { fetchAdminEnquiries } from '../../services/enquiryService.js';
import { cn } from '../../utils/cn.js';

function resolvePhaseTranslationKey(plannedIn = '') {
  const normalized = String(plannedIn || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
  if (normalized === 'phase4' || normalized === 'phase5' || normalized === 'phase6') {
    return normalized;
  }
  return null;
}

/**
 * Permission-scoped Administrator Dashboard backed by GET /api/dashboard/summary
 * and optional GET /api/enquiries?page=1&limit=5 (only when enquiries:read is granted).
 */
export default function AdminDashboardPage() {
  const { language, isGujarati, t, resolveField, toLocalizedPath } =
    useLanguage();
  const { admin, hasPermission } = useAuth();

  const canReadEnquiries = hasPermission(ADMIN_PERMISSIONS.ENQUIRIES_READ);
  const canReadActivity = hasPermission(ADMIN_PERMISSIONS.ACTIVITY_READ);

  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [summaryError, setSummaryError] = useState(null);

  const [recentEnquiries, setRecentEnquiries] = useState([]);
  const [isLoadingEnquiries, setIsLoadingEnquiries] = useState(false);
  const [enquiriesError, setEnquiriesError] = useState(null);

  const isMountedRef = useRef(true);
  const isFetchingDashboardRef = useRef(false);
  const isFetchingEnquiriesRef = useRef(false);
  const dashboardAbortRef = useRef(null);
  const enquiriesAbortRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      dashboardAbortRef.current?.abort();
      enquiriesAbortRef.current?.abort();
    };
  }, []);

  const loadEnquiriesOnly = useCallback(async () => {
    if (!canReadEnquiries || isFetchingEnquiriesRef.current) {
      return;
    }

    enquiriesAbortRef.current?.abort();
    const controller = new AbortController();
    enquiriesAbortRef.current = controller;

    isFetchingEnquiriesRef.current = true;
    setIsLoadingEnquiries(true);
    setEnquiriesError(null);

    try {
      const response = await fetchAdminEnquiries(
        { page: 1, limit: 5, sortBy: 'createdAt', sortOrder: 'desc' },
        { signal: controller.signal }
      );
      if (!isMountedRef.current) return;
      setRecentEnquiries(
        Array.isArray(response?.data?.enquiries) ? response.data.enquiries : []
      );
    } catch (error) {
      if (!isMountedRef.current || isRequestCanceled(error)) return;
      setEnquiriesError(
        error?.message || t('adminPortal.dashboard.recentEnquiries.errorMessage')
      );
    } finally {
      isFetchingEnquiriesRef.current = false;
      if (isMountedRef.current) {
        setIsLoadingEnquiries(false);
      }
    }
  }, [canReadEnquiries, t]);

  const loadDashboardData = useCallback(
    async ({ manual = false } = {}) => {
      if (isFetchingDashboardRef.current) {
        return;
      }

      dashboardAbortRef.current?.abort();
      const summaryController = new AbortController();
      dashboardAbortRef.current = summaryController;

      let enquiriesController = null;
      if (canReadEnquiries) {
        enquiriesAbortRef.current?.abort();
        enquiriesController = new AbortController();
        enquiriesAbortRef.current = enquiriesController;
        isFetchingEnquiriesRef.current = true;
        setIsLoadingEnquiries(true);
        setEnquiriesError(null);
      } else {
        setRecentEnquiries([]);
        setIsLoadingEnquiries(false);
        setEnquiriesError(null);
      }

      isFetchingDashboardRef.current = true;
      setSummaryError(null);
      if (manual) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      try {
        const summaryPromise = fetchDashboardSummary({
          signal: summaryController.signal,
        });
        const enquiriesPromise = canReadEnquiries
          ? fetchAdminEnquiries(
              { page: 1, limit: 5, sortBy: 'createdAt', sortOrder: 'desc' },
              { signal: enquiriesController.signal }
            )
          : null;

        const [summaryResult, enquiriesResult] = await Promise.allSettled([
          summaryPromise,
          ...(enquiriesPromise ? [enquiriesPromise] : []),
        ]);

        if (!isMountedRef.current) return;

        if (summaryResult.status === 'fulfilled') {
          setSummary(summaryResult.value?.data || null);
          setSummaryError(null);
        } else if (!isRequestCanceled(summaryResult.reason)) {
          setSummaryError(
            summaryResult.reason?.message ||
              t('adminPortal.dashboard.errorFallback')
          );
        }

        if (enquiriesPromise && enquiriesResult) {
          if (enquiriesResult.status === 'fulfilled') {
            setRecentEnquiries(
              Array.isArray(enquiriesResult.value?.data?.enquiries)
                ? enquiriesResult.value.data.enquiries
                : []
            );
            setEnquiriesError(null);
          } else if (!isRequestCanceled(enquiriesResult.reason)) {
            setEnquiriesError(
              enquiriesResult.reason?.message ||
                t('adminPortal.dashboard.recentEnquiries.errorMessage')
            );
          }
        }
      } finally {
        isFetchingDashboardRef.current = false;
        isFetchingEnquiriesRef.current = false;
        if (isMountedRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
          setIsLoadingEnquiries(false);
        }
      }
    },
    [canReadEnquiries, t]
  );

  useEffect(() => {
    loadDashboardData({ manual: false });
  }, [loadDashboardData]);

  const roleDisplay = admin?.role?.displayName
    ? resolveField(admin.role.displayName)
    : { text: admin?.role?.name || '', resolvedLang: language };
  const adminDisplayName =
    admin?.fullName || t('adminPortal.dashboard.fallbackName');
  const formattedLastLogin = formatDashboardTimestamp(
    admin?.lastLoginAt,
    language
  );

  const unavailableModules = Array.isArray(summary?.unavailableModules)
    ? summary.unavailableModules
    : [];
  const isEventsGalleryRole =
    (summary?.role || admin?.role?.name) === ADMIN_ROLES.EVENTS_GALLERY_ADMIN;

  return (
    <div className="space-y-8">
      <div className="border-b border-bronze/25 pb-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p
              className={cn(
                'text-xs font-medium text-bronze',
                isGujarati
                  ? 'font-gujarati-body'
                  : 'uppercase tracking-[0.2em]'
              )}
            >
              {t('adminPortal.dashboard.eyebrow')}
            </p>
            <h1
              className={cn(
                'mt-2 font-heading text-3xl font-semibold text-burgundy-dark',
                isGujarati && 'font-gujarati-heading'
              )}
            >
              {t('adminPortal.dashboard.title')}
            </h1>
            <p
              className={cn(
                'mt-2 text-sm leading-relaxed text-charcoal/85 sm:text-base',
                isGujarati && 'font-gujarati-body'
              )}
            >
              {t('adminPortal.dashboard.welcomePrefix')}{' '}
              <strong className="font-semibold text-charcoal">
                {adminDisplayName}
              </strong>
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-charcoal/75">
              {roleDisplay.text && (
                <Badge variant="burgundy" lang={roleDisplay.resolvedLang}>
                  {roleDisplay.text}
                </Badge>
              )}
              <span>
                {t('adminPortal.dashboard.lastLoginLabel')}:{' '}
                {formattedLastLogin || t('adminPortal.dashboard.lastLoginNever')}
              </span>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => loadDashboardData({ manual: true })}
            disabled={isLoading || isRefreshing}
            className="shrink-0 self-start sm:self-auto"
          >
            {isRefreshing
              ? t('adminPortal.dashboard.refreshingLabel')
              : t('adminPortal.dashboard.refreshLabel')}
          </Button>
        </div>
      </div>

      {isLoading ? (
        <StatusState
          variant="loading"
          title={t('adminPortal.dashboard.loadingTitle')}
          message={t('adminPortal.dashboard.loadingMessage')}
          lang={language}
          className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
        />
      ) : summaryError && !summary ? (
        <div className="space-y-6">
          <StatusState
            variant="error"
            title={t('adminPortal.dashboard.errorTitle')}
            message={summaryError}
            actionLabel={t('adminPortal.dashboard.retryLabel')}
            onAction={() => loadDashboardData({ manual: false })}
            lang={language}
            className="rounded-sm border-bronze bg-ivory-surface heritage-card-shadow"
          />

          <DashboardQuickActions
            hasPermission={hasPermission}
            isGujarati={isGujarati}
            t={t}
            toLocalizedPath={toLocalizedPath}
          />
        </div>
      ) : (
        <div className="space-y-8">
          {summaryError && (
            <StatusState
              variant="error"
              title={t('adminPortal.dashboard.errorTitle')}
              message={summaryError}
              actionLabel={t('adminPortal.dashboard.retryLabel')}
              onAction={() => loadDashboardData({ manual: true })}
              lang={language}
              className="rounded-sm border-bronze bg-ivory-surface p-4 sm:p-5"
            />
          )}

          <DashboardMetricsGrid
            metrics={summary?.metrics}
            hasPermission={hasPermission}
            language={language}
            isGujarati={isGujarati}
            t={t}
          />

          {canReadEnquiries && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <DashboardEnquirySummary
                enquiriesMetrics={summary?.metrics?.enquiries}
                language={language}
                isGujarati={isGujarati}
                t={t}
              />

              <DashboardRecentEnquiries
                enquiries={recentEnquiries}
                isLoading={isLoadingEnquiries}
                errorMessage={enquiriesError}
                onRetry={loadEnquiriesOnly}
                language={language}
                isGujarati={isGujarati}
                t={t}
              />
            </div>
          )}

          {canReadActivity && (
            <DashboardRecentActivity
              activities={summary?.recentActivities || []}
              language={language}
              isGujarati={isGujarati}
              t={t}
            />
          )}

          <DashboardQuickActions
            hasPermission={hasPermission}
            isGujarati={isGujarati}
            t={t}
            toLocalizedPath={toLocalizedPath}
          />

          <Card
            as="section"
            aria-labelledby="dashboard-upcoming-modules-heading"
            variant="sandstone"
            padding="md"
            className="space-y-4 rounded-sm border-bronze/30 bg-sandstone/30"
          >
            <div>
              <h2
                id="dashboard-upcoming-modules-heading"
                className={cn(
                  'font-heading text-xl font-semibold text-burgundy-dark',
                  isGujarati && 'font-gujarati-heading'
                )}
              >
                {t('adminPortal.dashboard.upcomingModules.heading')}
              </h2>
              <p
                className={cn(
                  'mt-1 text-xs leading-relaxed text-charcoal/80 sm:text-sm',
                  isGujarati && 'font-gujarati-body'
                )}
              >
                {t('adminPortal.dashboard.upcomingModules.subtitle')}
              </p>
            </div>

            {isEventsGalleryRole && unavailableModules.length > 0 && (
              <StatusState
                variant="info"
                message={t(
                  'adminPortal.dashboard.upcomingModules.scopedRoleNotice'
                )}
                lang={language}
                className="rounded-sm border-bronze/30 bg-ivory p-4 sm:p-4"
              />
            )}

            {unavailableModules.length > 0 ? (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {unavailableModules.map((mod) => {
                  const phaseKey = resolvePhaseTranslationKey(mod.plannedIn);
                  const moduleLabel = t(
                    `adminPortal.dashboard.upcomingModules.modules.${mod.key}`
                  );
                  const phaseLabel = phaseKey
                    ? t(`adminPortal.dashboard.upcomingModules.phases.${phaseKey}`)
                    : mod.plannedIn;

                  return (
                    <li
                      key={mod.key}
                      className="flex items-center justify-between gap-3 rounded-sm border border-bronze/25 bg-ivory px-4 py-3"
                    >
                      <span
                        className={cn(
                          'text-sm font-medium text-charcoal',
                          isGujarati && 'font-gujarati-body'
                        )}
                      >
                        {moduleLabel}
                      </span>
                      <Badge variant="outline" lang={language}>
                        {phaseLabel}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p
                className={cn(
                  'text-sm text-charcoal/75',
                  isGujarati && 'font-gujarati-body'
                )}
              >
                {t('adminPortal.dashboard.upcomingModules.emptyMessage')}
              </p>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
