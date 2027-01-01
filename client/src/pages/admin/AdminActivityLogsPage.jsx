import { useCallback, useEffect, useRef, useState } from 'react';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { fetchActivityLogs } from '../../services/activityLogsService.js';
import {
  formatDashboardTimestamp,
  isRequestCanceled,
} from '../../services/dashboardService.js';
import { cn } from '../../utils/cn.js';

const RESOURCE_TYPE_OPTIONS = [
  'auth',
  'admin',
  'role',
  'setting',
  'page',
  'enquiry',
  'media',
  'person',
  'president',
  'committee',
  'gallery',
  'event',
  'announcement',
];

const INPUT_CLASS =
  'mt-1 block w-full border border-bronze/40 bg-ivory px-3 py-2 text-sm text-charcoal focus:border-burgundy focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/30';

function formatSanitizedMetadata(metadata, fallbackLabel) {
  if (!metadata || typeof metadata !== 'object') return fallbackLabel;
  const keys = Object.keys(metadata);
  if (keys.length === 0) return fallbackLabel;
  try {
    return JSON.stringify(metadata);
  } catch {
    return fallbackLabel;
  }
}

/**
 * Audit & Activity Logs viewer (/admin/activity-logs) — read-only, Super Admin only.
 */
export default function AdminActivityLogsPage() {
  const { language, isGujarati, t } = useLanguage();

  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [actionInput, setActionInput] = useState('');
  const [appliedAction, setAppliedAction] = useState('');
  const [resourceTypeFilter, setResourceTypeFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [dateRangeError, setDateRangeError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState(null);

  const isMountedRef = useRef(true);
  const abortRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const loadLogs = useCallback(async () => {
    if (fromDate && toDate && fromDate > toDate) {
      setDateRangeError(t('adminPortal.activityLogs.filters.dateRangeError'));
      setIsLoading(false);
      return;
    }

    setDateRangeError(null);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetchActivityLogs(
        {
          page: currentPage,
          limit: 20,
          search: appliedSearch || undefined,
          action: appliedAction || undefined,
          resourceType: resourceTypeFilter || undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        },
        { signal: controller.signal }
      );
      if (!isMountedRef.current) return;

      setLogs(Array.isArray(response?.data?.logs) ? response.data.logs : []);
      setPagination(
        response?.meta?.pagination || {
          page: currentPage,
          limit: 20,
          total: 0,
          totalPages: 1,
        }
      );
    } catch (error) {
      if (!isMountedRef.current || isRequestCanceled(error)) return;
      setErrorMessage(
        error?.message || t('adminPortal.activityLogs.errorFallback')
      );
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [
    appliedAction,
    appliedSearch,
    currentPage,
    fromDate,
    resourceTypeFilter,
    t,
    toDate,
  ]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleFilterSubmit = (event) => {
    event.preventDefault();
    setAppliedSearch(searchInput.trim());
    setAppliedAction(actionInput.trim());
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setActionInput('');
    setAppliedAction('');
    setResourceTypeFilter('');
    setFromDate('');
    setToDate('');
    setDateRangeError(null);
    setCurrentPage(1);
  };

  const hasFilters = Boolean(
    appliedSearch || appliedAction || resourceTypeFilter || fromDate || toDate
  );
  const totalPages = Math.max(1, pagination.totalPages || 1);

  return (
    <div
      lang={isGujarati ? 'gu' : 'en'}
      className={cn('space-y-6', isGujarati && 'font-gujarati-body')}
    >
      <div className="border-b border-bronze/25 pb-5">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-bronze">
          {t('adminPortal.activityLogs.eyebrow')}
        </p>
        <h1
          className={cn(
            'mt-2 text-2xl font-semibold text-charcoal sm:text-3xl',
            isGujarati ? 'font-gujarati-heading' : 'font-heading'
          )}
        >
          {t('adminPortal.activityLogs.title')}
        </h1>
        <p className="mt-1 text-sm text-charcoal/80">
          {t('adminPortal.activityLogs.subtitle')}
        </p>
      </div>

      {/* Filters */}
      <Card padding="md" className="space-y-4">
        <form
          onSubmit={handleFilterSubmit}
          className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end"
        >
          <div className="md:col-span-4">
            <label
              htmlFor="activity-search-input"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.activityLogs.filters.searchLabel')}
            </label>
            <input
              id="activity-search-input"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('adminPortal.activityLogs.filters.searchPlaceholder')}
              className={INPUT_CLASS}
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="activity-action-input"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.activityLogs.filters.actionLabel')}
            </label>
            <input
              id="activity-action-input"
              type="text"
              value={actionInput}
              onChange={(e) => setActionInput(e.target.value)}
              placeholder={t('adminPortal.activityLogs.filters.actionPlaceholder')}
              className={INPUT_CLASS}
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="activity-resource-filter"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.activityLogs.filters.resourceTypeLabel')}
            </label>
            <select
              id="activity-resource-filter"
              value={resourceTypeFilter}
              onChange={(e) => {
                setResourceTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className={INPUT_CLASS}
            >
              <option value="">
                {t('adminPortal.activityLogs.filters.allResources')}
              </option>
              {RESOURCE_TYPE_OPTIONS.map((typeKey) => (
                <option key={typeKey} value={typeKey}>
                  {typeKey}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2 md:col-span-3 md:justify-end">
            <Button type="submit" size="sm">
              {t('adminPortal.activityLogs.filters.searchButton')}
            </Button>
            {hasFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetFilters}
              >
                {t('adminPortal.activityLogs.filters.resetFilters')}
              </Button>
            )}
          </div>
        </form>

        <div className="grid grid-cols-1 gap-3 border-t border-bronze/15 pt-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="activity-from-date"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.activityLogs.filters.fromDateLabel')}
            </label>
            <input
              id="activity-from-date"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setCurrentPage(1);
              }}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="activity-to-date"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.activityLogs.filters.toDateLabel')}
            </label>
            <input
              id="activity-to-date"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setCurrentPage(1);
              }}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        {dateRangeError && (
          <p role="alert" className="text-xs text-burgundy">
            {dateRangeError}
          </p>
        )}
      </Card>

      {/* Content */}
      {isLoading ? (
        <StatusState
          variant="loading"
          title={t('adminPortal.activityLogs.loadingTitle')}
          message={t('adminPortal.activityLogs.loadingMessage')}
        />
      ) : errorMessage ? (
        <StatusState
          variant="error"
          title={t('adminPortal.activityLogs.errorTitle')}
          message={errorMessage}
          actionLabel={t('adminPortal.activityLogs.retryLabel')}
          onAction={loadLogs}
        />
      ) : logs.length === 0 ? (
        <StatusState
          variant="empty"
          title={t('adminPortal.activityLogs.emptyTitle')}
          message={t('adminPortal.activityLogs.emptyMessage')}
          actionLabel={
            hasFilters ? t('adminPortal.activityLogs.filters.resetFilters') : undefined
          }
          onAction={hasFilters ? handleResetFilters : undefined}
        />
      ) : (
        <div className="space-y-3">
          {logs.map((log) => (
            <Card key={log.id} padding="md" className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="burgundy">
                    {typeof log.action === 'string' ? log.action : String(log.action || '')}
                  </Badge>
                  <Badge variant="outline">
                    {typeof log.resourceType === 'string'
                      ? log.resourceType
                      : String(log.resourceType || '')}
                    {log.resourceId ? ` · ${String(log.resourceId)}` : ''}
                  </Badge>
                </div>
                <span className="text-xs text-charcoal/70">
                  {formatDashboardTimestamp(log.createdAt, language)}
                </span>
              </div>

              <p className="text-sm font-medium text-charcoal">
                {typeof log.summary === 'string'
                  ? log.summary
                  : log.summary
                    ? JSON.stringify(log.summary)
                    : ''}
              </p>

              <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-charcoal/75">
                <span>
                  {t('adminPortal.activityLogs.table.actorLabel')}:{' '}
                  {(typeof log.actorEmail === 'string' && log.actorEmail) ||
                    t('adminPortal.activityLogs.table.systemActor')}
                  {log.actorRole
                    ? ` (${
                        typeof log.actorRole === 'string'
                          ? log.actorRole
                          : log.actorRole?.name || ''
                      })`
                    : ''}
                </span>
                {typeof log.ipAddress === 'string' && log.ipAddress && (
                  <span>
                    {t('adminPortal.activityLogs.table.ipLabel')}: {log.ipAddress}
                  </span>
                )}
              </div>

              <p className="break-all border border-bronze/15 bg-sandstone/20 px-3 py-1.5 text-[11px] text-charcoal/75">
                <span className="font-medium">
                  {t('adminPortal.activityLogs.table.metadataLabel')}:{' '}
                </span>
                {formatSanitizedMetadata(
                  log.metadata,
                  t('adminPortal.activityLogs.table.noMetadata')
                )}
              </p>
            </Card>
          ))}

          <nav
            aria-label={t('adminPortal.activityLogs.paginationLabel')}
            className="flex flex-wrap items-center justify-between gap-3 border-t border-bronze/20 pt-4 text-xs text-charcoal"
          >
            <p className="text-charcoal/75">
              {t('adminPortal.activityLogs.pageOf')} {pagination.page} /{' '}
              {totalPages} · {t('adminPortal.activityLogs.totalLabel')}:{' '}
              {pagination.total}
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                {t('adminPortal.activityLogs.previousPage')}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage >= totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
              >
                {t('adminPortal.activityLogs.nextPage')}
              </Button>
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
