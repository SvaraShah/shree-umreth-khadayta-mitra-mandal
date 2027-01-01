import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { ADMIN_PERMISSIONS } from '../../constants/rbac.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { fetchAdminUsers } from '../../services/adminsService.js';
import {
  formatDashboardTimestamp,
  isRequestCanceled,
} from '../../services/dashboardService.js';
import { fetchAdminEnquiries } from '../../services/enquiryService.js';
import { cn } from '../../utils/cn.js';

const ENQUIRY_STATUSES = ['new', 'in_review', 'resolved', 'archived'];

const STATUS_BADGE_VARIANTS = Object.freeze({
  new: 'burgundy',
  in_review: 'accent',
  resolved: 'default',
  archived: 'outline',
});

const FILTER_INPUT_CLASS =
  'mt-1 block w-full border border-bronze/40 bg-ivory px-3 py-2 text-sm text-charcoal focus:border-burgundy focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/30';

/**
 * Contact Enquiries listing route (/admin/enquiries) with search, status/handler/date filters,
 * sorting, pagination, and Super Admin handler dropdown.
 */
export default function AdminEnquiriesListPage() {
  const { language, isGujarati, t } = useLanguage();
  const { hasPermission } = useAuth();
  const canManageAdmins = hasPermission(ADMIN_PERMISSIONS.ADMINS_MANAGE);

  const [enquiries, setEnquiries] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [handlerOptions, setHandlerOptions] = useState([]);

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [handlerFilter, setHandlerFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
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

  useEffect(() => {
    if (!canManageAdmins) {
      setHandlerOptions([]);
      return;
    }

    const controller = new AbortController();
    fetchAdminUsers(
      {
        role: 'content_admin',
        isActive: true,
        onboardingStatus: 'completed',
        limit: 100,
      },
      { signal: controller.signal }
    )
      .then((res) => {
        if (!isMountedRef.current) return;
        setHandlerOptions(
          Array.isArray(res?.data?.admins) ? res.data.admins : []
        );
      })
      .catch(() => {
        // Non-blocking: handler dropdown falls back to All Handlers / Unassigned Only.
      });

    return () => controller.abort();
  }, [canManageAdmins]);

  const loadEnquiries = useCallback(async () => {
    if (fromDate && toDate && fromDate > toDate) {
      setDateRangeError(t('adminPortal.enquiries.list.dateRangeError'));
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
      const response = await fetchAdminEnquiries(
        {
          page: currentPage,
          limit: 10,
          status: statusFilter || undefined,
          handledBy: canManageAdmins && handlerFilter ? handlerFilter : undefined,
          search: appliedSearch || undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          sortBy,
          sortOrder,
        },
        { signal: controller.signal }
      );

      if (!isMountedRef.current) return;

      setEnquiries(
        Array.isArray(response?.data?.enquiries) ? response.data.enquiries : []
      );
      setPagination(
        response?.meta?.pagination || {
          page: currentPage,
          limit: 10,
          total: 0,
          totalPages: 1,
        }
      );
    } catch (error) {
      if (!isMountedRef.current || isRequestCanceled(error)) return;
      setErrorMessage(
        error?.message || t('adminPortal.enquiries.list.errorFallback')
      );
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [
    appliedSearch,
    canManageAdmins,
    currentPage,
    fromDate,
    handlerFilter,
    sortBy,
    sortOrder,
    statusFilter,
    t,
    toDate,
  ]);

  useEffect(() => {
    loadEnquiries();
  }, [loadEnquiries]);

  const hasActiveFilters = Boolean(
    appliedSearch || statusFilter || handlerFilter || fromDate || toDate
  );

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    setAppliedSearch(searchInput.trim());
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setStatusFilter('');
    setHandlerFilter('');
    setFromDate('');
    setToDate('');
    setSortBy('createdAt');
    setSortOrder('desc');
    setDateRangeError(null);
    setCurrentPage(1);
  };

  const totalPages = Math.max(1, pagination.totalPages || 1);

  return (
    <div
      lang={isGujarati ? 'gu' : 'en'}
      className={cn('space-y-6', isGujarati && 'font-gujarati-body')}
    >
      <div className="border-b border-bronze/25 pb-5">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-bronze">
          {t('adminPortal.enquiries.list.eyebrow')}
        </p>
        <h1
          className={cn(
            'mt-2 text-2xl font-semibold text-charcoal sm:text-3xl',
            isGujarati ? 'font-gujarati-heading' : 'font-heading'
          )}
        >
          {t('adminPortal.enquiries.list.title')}
        </h1>
        <p className="mt-1 text-sm text-charcoal/80">
          {t('adminPortal.enquiries.list.subtitle')}
        </p>
      </div>

      {/* Filters */}
      <Card padding="md" className="space-y-4">
        <form
          onSubmit={handleSearchSubmit}
          className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end"
        >
          <div className="md:col-span-5">
            <label
              htmlFor="enquiries-search-input"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.enquiries.list.searchLabel')}
            </label>
            <input
              id="enquiries-search-input"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('adminPortal.enquiries.list.searchPlaceholder')}
              className={FILTER_INPUT_CLASS}
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="enquiries-status-filter"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.enquiries.list.statusLabel')}
            </label>
            <select
              id="enquiries-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className={FILTER_INPUT_CLASS}
            >
              <option value="">
                {t('adminPortal.enquiries.list.allStatuses')}
              </option>
              {ENQUIRY_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {t(`adminPortal.enquiries.statuses.${status}`)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2 md:col-span-4 md:justify-end">
            <Button type="submit" variant="primary" size="sm">
              {t('adminPortal.enquiries.list.searchButton')}
            </Button>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetFilters}
              >
                {t('adminPortal.enquiries.list.resetFilters')}
              </Button>
            )}
          </div>
        </form>

        <div className="grid grid-cols-1 gap-3 border-t border-bronze/15 pt-3 sm:grid-cols-2 lg:grid-cols-5">
          {canManageAdmins && (
            <div>
              <label
                htmlFor="enquiries-handler-filter"
                className="block text-xs font-medium text-charcoal"
              >
                {t('adminPortal.enquiries.list.handlerLabel')}
              </label>
              <select
                id="enquiries-handler-filter"
                value={handlerFilter}
                onChange={(e) => {
                  setHandlerFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className={FILTER_INPUT_CLASS}
              >
                <option value="">
                  {t('adminPortal.enquiries.list.allHandlers')}
                </option>
                <option value="unassigned">
                  {t('adminPortal.enquiries.list.unassignedOption')}
                </option>
                {handlerOptions.map((admin) => (
                  <option key={admin.id} value={admin.id}>
                    {admin.fullName} ({admin.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="enquiries-from-date"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.enquiries.list.fromDateLabel')}
            </label>
            <input
              id="enquiries-from-date"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setCurrentPage(1);
              }}
              className={FILTER_INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="enquiries-to-date"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.enquiries.list.toDateLabel')}
            </label>
            <input
              id="enquiries-to-date"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setCurrentPage(1);
              }}
              className={FILTER_INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="enquiries-sort-by"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.enquiries.list.sortByLabel')}
            </label>
            <select
              id="enquiries-sort-by"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setCurrentPage(1);
              }}
              className={FILTER_INPUT_CLASS}
            >
              <option value="createdAt">
                {t('adminPortal.enquiries.list.sortOptions.createdAt')}
              </option>
              <option value="updatedAt">
                {t('adminPortal.enquiries.list.sortOptions.updatedAt')}
              </option>
              <option value="status">
                {t('adminPortal.enquiries.list.sortOptions.status')}
              </option>
            </select>
          </div>

          <div>
            <label
              htmlFor="enquiries-sort-order"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.enquiries.list.sortOrderLabel')}
            </label>
            <select
              id="enquiries-sort-order"
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value);
                setCurrentPage(1);
              }}
              className={FILTER_INPUT_CLASS}
            >
              <option value="desc">
                {t('adminPortal.enquiries.list.sortOrderOptions.desc')}
              </option>
              <option value="asc">
                {t('adminPortal.enquiries.list.sortOrderOptions.asc')}
              </option>
            </select>
          </div>
        </div>

        {dateRangeError && (
          <p role="alert" className="text-xs text-burgundy">
            {dateRangeError}
          </p>
        )}
      </Card>

      {/* States & Listing */}
      {isLoading ? (
        <StatusState
          variant="loading"
          title={t('adminPortal.enquiries.list.loadingTitle')}
          message={t('adminPortal.enquiries.list.loadingMessage')}
        />
      ) : errorMessage ? (
        <StatusState
          variant="error"
          title={t('adminPortal.enquiries.list.errorTitle')}
          message={errorMessage}
          actionLabel={t('adminPortal.enquiries.list.retryLabel')}
          onAction={loadEnquiries}
        />
      ) : enquiries.length === 0 ? (
        <StatusState
          variant="empty"
          title={t('adminPortal.enquiries.list.emptyTitle')}
          message={
            hasActiveFilters
              ? t('adminPortal.enquiries.list.emptyFilteredMessage')
              : t('adminPortal.enquiries.list.emptyMessage')
          }
          actionLabel={
            hasActiveFilters
              ? t('adminPortal.enquiries.list.resetFilters')
              : undefined
          }
          onAction={hasActiveFilters ? handleResetFilters : undefined}
        />
      ) : (
        <div className="space-y-4">
          {enquiries.map((enquiry) => (
            <Card key={enquiry.id} padding="md">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-charcoal">
                      {enquiry.subject}
                    </h2>
                    <Badge
                      variant={
                        STATUS_BADGE_VARIANTS[enquiry.status] || 'default'
                      }
                    >
                      {t(`adminPortal.enquiries.statuses.${enquiry.status}`)}
                    </Badge>
                    {enquiry.handledBy ? (
                      <Badge variant="outline">
                        {enquiry.handledBy.fullName}
                      </Badge>
                    ) : (
                      <Badge variant="outline">
                        {t('adminPortal.enquiries.list.unassignedBadge')}
                      </Badge>
                    )}
                  </div>

                  <p className="text-sm text-charcoal/80">
                    {enquiry.fullName} · {enquiry.email}
                  </p>

                  {enquiry.message && (
                    <p className="line-clamp-2 text-xs text-charcoal/70">
                      {enquiry.message}
                    </p>
                  )}

                  <p className="text-xs text-charcoal/65">
                    {t('adminPortal.enquiries.list.submittedOn')}:{' '}
                    {formatDashboardTimestamp(enquiry.createdAt, language)}
                  </p>
                </div>

                <div className="shrink-0">
                  <Link
                    to={`/admin/enquiries/${enquiry.id}`}
                    className="inline-flex items-center justify-center border border-burgundy bg-burgundy px-4 py-2 text-xs font-medium text-ivory transition-colors hover:bg-burgundy-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40"
                  >
                    {t('adminPortal.enquiries.list.viewDetailAction')}
                  </Link>
                </div>
              </div>
            </Card>
          ))}

          {/* Pagination */}
          <nav
            aria-label={t('adminPortal.enquiries.list.paginationLabel')}
            className="flex flex-wrap items-center justify-between gap-3 border-t border-bronze/20 pt-4 text-sm text-charcoal"
          >
            <p className="text-xs text-charcoal/75">
              {t('adminPortal.enquiries.list.pageOf')} {pagination.page} /{' '}
              {totalPages} · {t('adminPortal.enquiries.list.totalLabel')}:{' '}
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
                {t('adminPortal.enquiries.list.previousPage')}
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
                {t('adminPortal.enquiries.list.nextPage')}
              </Button>
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
