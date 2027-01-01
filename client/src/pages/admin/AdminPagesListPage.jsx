import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { ADMIN_PERMISSIONS } from '../../constants/rbac.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  formatDashboardTimestamp,
  isRequestCanceled,
} from '../../services/dashboardService.js';
import { listAdminPages } from '../../services/pagesService.js';
import { cn } from '../../utils/cn.js';
import {
  isProtectedSystemPage,
  PAGE_STATUSES,
} from '../../utils/pageValidation.js';

const STATUS_BADGE_VARIANTS = Object.freeze({
  published: 'burgundy',
  draft: 'accent',
  unpublished: 'default',
  archived: 'outline',
});

/**
 * Admin CMS Pages listing route (/admin/pages) with search, status/deleted filtering,
 * sorting, pagination, and strict permission scoping.
 */
export default function AdminPagesListPage() {
  const { language, isGujarati, t } = useLanguage();
  const { hasPermission } = useAuth();
  const location = useLocation();

  const canManagePages = hasPermission(ADMIN_PERMISSIONS.PAGES_MANAGE);

  const [pages, setPages] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('updatedAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState(null);
  const [bannerNotice, setBannerNotice] = useState(
    () => location.state?.noticeType || null
  );

  const isMountedRef = useRef(true);
  const abortRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const fetchPages = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await listAdminPages(
        {
          page: currentPage,
          limit: 10,
          status: statusFilter || undefined,
          search: appliedSearch || undefined,
          sortBy,
          sortOrder,
          isDeleted: canManagePages && includeDeleted ? true : undefined,
        },
        { signal: controller.signal }
      );

      if (!isMountedRef.current) return;

      setPages(Array.isArray(response?.data?.pages) ? response.data.pages : []);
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
      setErrorMessage(error?.message || t('adminPortal.pages.list.errorFallback'));
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [
    appliedSearch,
    canManagePages,
    currentPage,
    includeDeleted,
    sortBy,
    sortOrder,
    statusFilter,
    t,
  ]);

  useEffect(() => {
    fetchPages();
  }, [fetchPages]);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    setCurrentPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setStatusFilter('');
    setSortBy('updatedAt');
    setSortOrder('desc');
    setIncludeDeleted(false);
    setCurrentPage(1);
  };

  const hasActiveFilters = Boolean(
    appliedSearch ||
      statusFilter ||
      includeDeleted ||
      sortBy !== 'updatedAt' ||
      sortOrder !== 'desc'
  );

  const inputClass = cn(
    'w-full rounded-sm border border-bronze/35 bg-ivory px-3 py-2 text-sm text-charcoal placeholder:text-charcoal/50 focus:border-burgundy focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-burgundy',
    isGujarati && 'font-gujarati-body'
  );

  return (
    <div className="space-y-6">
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
              {t('adminPortal.pages.list.eyebrow')}
            </p>
            <h1
              className={cn(
                'mt-2 font-heading text-3xl font-semibold text-burgundy-dark',
                isGujarati && 'font-gujarati-heading'
              )}
            >
              {t('adminPortal.pages.list.title')}
            </h1>
            <p
              className={cn(
                'mt-2 max-w-3xl text-sm leading-relaxed text-charcoal/85 sm:text-base',
                isGujarati && 'font-gujarati-body'
              )}
            >
              {t('adminPortal.pages.list.subtitle')}
            </p>
          </div>

          {canManagePages && (
            <Link
              to="/admin/pages/new"
              className={cn(
                'inline-flex shrink-0 items-center justify-center rounded-sm border border-burgundy bg-burgundy px-4 py-2.5 text-sm font-medium text-ivory transition-colors hover:border-burgundy-dark hover:bg-burgundy-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy',
                isGujarati && 'font-gujarati-body'
              )}
            >
              {t('adminPortal.pages.list.createButton')}
            </Link>
          )}
        </div>
      </div>

      {!canManagePages && (
        <StatusState
          variant="info"
          message={t('adminPortal.pages.editor.readOnlyNotice')}
          lang={language}
          className="rounded-sm border-bronze/30 bg-sandstone/30 p-4 sm:p-4"
        />
      )}

      {bannerNotice === 'deleted' && (
        <StatusState
          variant="info"
          message={t('adminPortal.pages.editor.feedback.deletedSuccess')}
          actionLabel={t('adminPortal.closeMenu')}
          onAction={() => setBannerNotice(null)}
          lang={language}
          className="rounded-sm border-bronze/35 bg-ivory-surface p-4 sm:p-4"
        />
      )}

      <Card
        variant="default"
        padding="md"
        className="space-y-4 rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
      >
        <form
          onSubmit={handleSearchSubmit}
          className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end"
        >
          <div className="md:col-span-4">
            <label
              htmlFor="pages-search-input"
              className="block text-xs font-medium text-charcoal/80"
            >
              {t('adminPortal.pages.list.searchLabel')}
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="pages-search-input"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t('adminPortal.pages.list.searchPlaceholder')}
                className={inputClass}
              />
              <Button type="submit" variant="outline" size="sm" className="shrink-0">
                {t('adminPortal.pages.list.searchButton')}
              </Button>
            </div>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="pages-status-filter"
              className="block text-xs font-medium text-charcoal/80"
            >
              {t('adminPortal.pages.list.statusFilterLabel')}
            </label>
            <select
              id="pages-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className={cn(inputClass, 'mt-1.5')}
            >
              <option value="">{t('adminPortal.pages.list.allStatuses')}</option>
              {PAGE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {t(`adminPortal.pages.statuses.${st}`)}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="pages-sort-by"
              className="block text-xs font-medium text-charcoal/80"
            >
              {t('adminPortal.pages.list.sortByLabel')}
            </label>
            <select
              id="pages-sort-by"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setCurrentPage(1);
              }}
              className={cn(inputClass, 'mt-1.5')}
            >
              <option value="updatedAt">
                {t('adminPortal.pages.list.sortOptions.updatedAt')}
              </option>
              <option value="createdAt">
                {t('adminPortal.pages.list.sortOptions.createdAt')}
              </option>
              <option value="publishedAt">
                {t('adminPortal.pages.list.sortOptions.publishedAt')}
              </option>
              <option value="title">
                {t('adminPortal.pages.list.sortOptions.title')}
              </option>
              <option value="slug">
                {t('adminPortal.pages.list.sortOptions.slug')}
              </option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="pages-sort-order"
              className="block text-xs font-medium text-charcoal/80"
            >
              {t('adminPortal.pages.list.sortOrderLabel')}
            </label>
            <select
              id="pages-sort-order"
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value);
                setCurrentPage(1);
              }}
              className={cn(inputClass, 'mt-1.5')}
            >
              <option value="desc">
                {t('adminPortal.pages.list.sortOrderOptions.desc')}
              </option>
              <option value="asc">
                {t('adminPortal.pages.list.sortOrderOptions.asc')}
              </option>
            </select>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-bronze/20 pt-3">
          {canManagePages ? (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-charcoal">
              <input
                type="checkbox"
                checked={includeDeleted}
                onChange={(e) => {
                  setIncludeDeleted(e.target.checked);
                  setCurrentPage(1);
                }}
                className="h-4 w-4 rounded-sm border-bronze accent-burgundy"
              />
              <span className={cn(isGujarati && 'font-gujarati-body')}>
                {t('adminPortal.pages.list.includeDeletedLabel')}
              </span>
            </label>
          ) : (
            <span />
          )}

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleResetFilters}
            >
              {t('adminPortal.pages.list.resetFilters')}
            </Button>
          )}
        </div>
      </Card>

      {canManagePages && includeDeleted && (
        <StatusState
          variant="info"
          message={t('adminPortal.pages.list.deletedNotice')}
          lang={language}
          className="rounded-sm border-bronze/35 bg-sandstone/35 p-4 sm:p-4"
        />
      )}

      {isLoading ? (
        <StatusState
          variant="loading"
          title={t('adminPortal.pages.list.loadingTitle')}
          message={t('adminPortal.pages.list.loadingMessage')}
          lang={language}
          className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
        />
      ) : errorMessage ? (
        <StatusState
          variant="error"
          title={t('adminPortal.pages.list.errorTitle')}
          message={errorMessage}
          actionLabel={t('adminPortal.pages.list.retryLabel')}
          onAction={fetchPages}
          lang={language}
          className="rounded-sm border-bronze bg-ivory-surface heritage-card-shadow"
        />
      ) : pages.length === 0 ? (
        <StatusState
          variant="empty"
          title={t('adminPortal.pages.list.emptyTitle')}
          message={
            hasActiveFilters
              ? t('adminPortal.pages.list.emptyFilteredMessage')
              : t('adminPortal.pages.list.emptyMessage')
          }
          actionLabel={
            hasActiveFilters ? t('adminPortal.pages.list.resetFilters') : undefined
          }
          onAction={hasActiveFilters ? handleResetFilters : undefined}
          lang={language}
          className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            {pages.map((pageItem) => {
              const isSystem = isProtectedSystemPage(pageItem);
              const isSoftDeleted = Boolean(pageItem.isDeleted);
              const updatedDisplay = formatDashboardTimestamp(
                pageItem.updatedAt,
                language
              );

              return (
                <Card
                  key={pageItem.id}
                  variant="default"
                  padding="md"
                  className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
                >
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            STATUS_BADGE_VARIANTS[pageItem.status] || 'default'
                          }
                          lang={language}
                        >
                          {t(`adminPortal.pages.statuses.${pageItem.status}`)}
                        </Badge>

                        {isSystem && (
                          <Badge variant="solid" lang={language}>
                            {t('adminPortal.pages.list.systemBadge')}
                          </Badge>
                        )}

                        {isSoftDeleted && (
                          <Badge variant="outline" lang={language}>
                            {t('adminPortal.pages.list.deletedReadOnlyBadge')}
                          </Badge>
                        )}

                        <Badge variant="outline">
                          /{pageItem.slug}
                        </Badge>

                        <span className="text-xs font-medium text-charcoal/70">
                          {t('adminPortal.pages.list.versionPrefix')}
                          {pageItem.version ?? 0}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h2 className="font-heading text-xl font-semibold text-burgundy-dark">
                          {pageItem.title?.en || pageItem.slug}
                        </h2>
                        <p className="font-gujarati-body text-sm text-charcoal/85">
                          {pageItem.title?.gu ||
                            t('adminPortal.pages.preview.missingTranslationBadge')}
                        </p>
                      </div>

                      <p className="text-xs text-charcoal/75">
                        {t('adminPortal.pages.list.updatedLabel')}:{' '}
                        {updatedDisplay || '—'}
                        {pageItem.updatedBy?.fullName &&
                          ` · ${t('adminPortal.pages.list.updatedByLabel')}: ${pageItem.updatedBy.fullName}`}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      {isSoftDeleted ? (
                        <span className="text-xs font-medium text-charcoal/70">
                          {t('adminPortal.pages.list.deletedArchiveHint')}
                        </span>
                      ) : (
                        <Link
                          to={`/admin/pages/${pageItem.id}`}
                          className={cn(
                            'inline-flex items-center justify-center rounded-sm border border-bronze/45 bg-ivory px-4 py-2 text-xs font-medium text-burgundy-dark transition-colors hover:border-burgundy hover:bg-sandstone/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy',
                            isGujarati && 'font-gujarati-body'
                          )}
                        >
                          {canManagePages
                            ? t('adminPortal.pages.list.editAction')
                            : t('adminPortal.pages.list.viewAction')}
                        </Link>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          <nav
            aria-label={t('adminPortal.pages.list.paginationLabel')}
            className="flex flex-wrap items-center justify-between gap-3 border-t border-bronze/25 pt-4"
          >
            <p className="text-xs text-charcoal/80">
              {t('adminPortal.pages.list.pageOf')} {pagination.page}{' '}
              / {Math.max(pagination.totalPages || 1, 1)} ·{' '}
              {t('adminPortal.pages.list.totalResultsLabel')}:{' '}
              {pagination.total ?? pages.length}
            </p>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={pagination.page <= 1}
              >
                {t('adminPortal.pages.list.previousPage')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setCurrentPage((p) =>
                    Math.min(Math.max(pagination.totalPages || 1, 1), p + 1)
                  )
                }
                disabled={pagination.page >= Math.max(pagination.totalPages || 1, 1)}
              >
                {t('adminPortal.pages.list.nextPage')}
              </Button>
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
