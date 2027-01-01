import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { PageInitiativesEditor } from '../../components/admin/PageInitiativesEditor.jsx';
import { PagePreviewPanel } from '../../components/admin/PagePreviewPanel.jsx';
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
import {
  createAdminPage,
  getAdminPageById,
  softDeleteAdminPage,
  updateAdminPage,
} from '../../services/pagesService.js';
import { cn } from '../../utils/cn.js';
import {
  buildCreatePagePayload,
  buildUpdatePagePayload,
  createInitialPageFormValues,
  getPermittedLifecycleTransitions,
  getPublishReadiness,
  isProtectedSystemPage,
  validatePageForm,
} from '../../utils/pageValidation.js';

const STATUS_BADGE_VARIANTS = Object.freeze({
  published: 'burgundy',
  draft: 'accent',
  unpublished: 'default',
  archived: 'outline',
});

function resolveLifecycleFeedbackKey(previousStatus, targetStatus) {
  if (!targetStatus || previousStatus === targetStatus) {
    return 'savedSuccess';
  }
  if (previousStatus === 'archived') return 'restoredSuccess';
  if (targetStatus === 'published') return 'publishedSuccess';
  if (targetStatus === 'unpublished') return 'unpublishedSuccess';
  if (targetStatus === 'archived') return 'archivedSuccess';
  return 'savedSuccess';
}

/**
 * Dual-mode CMS Page Create (/admin/pages/new) and Edit/Preview (/admin/pages/:id) workspace.
 */
export default function AdminPageEditorPage() {
  const { id } = useParams();
  const isNew = !id;
  const location = useLocation();
  const navigate = useNavigate();

  const { language, isGujarati, t } = useLanguage();
  const { hasPermission } = useAuth();
  const canManagePages = hasPermission(ADMIN_PERMISSIONS.PAGES_MANAGE);

  const [pageRecord, setPageRecord] = useState(null);
  const [values, setValues] = useState(() => createInitialPageFormValues(null));
  const [fieldErrors, setFieldErrors] = useState({});

  const [isLoading, setIsLoading] = useState(!isNew);
  const [isNotFound, setIsNotFound] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReloadingLatest, setIsReloadingLatest] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [feedbackNotice, setFeedbackNotice] = useState(() => {
    if (location.state?.noticeType === 'created') {
      return {
        variant: 'info',
        message: t('adminPortal.pages.editor.feedback.createdSuccess'),
      };
    }
    return null;
  });
  const [conflictState, setConflictState] = useState(null);

  const [showPreview, setShowPreview] = useState(false);
  const [confirmUnpublishOpen, setConfirmUnpublishOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const isMountedRef = useRef(true);
  const abortRef = useRef(null);
  const isMutatingRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const loadPage = useCallback(
    async ({ preserveEdits = false } = {}) => {
      if (isNew || !id) {
        setPageRecord(null);
        setValues(createInitialPageFormValues(null));
        setFieldErrors({});
        setConflictState(null);
        setFeedbackNotice(null);
        setConfirmUnpublishOpen(false);
        setConfirmDeleteOpen(false);
        setIsLoading(false);
        setIsNotFound(false);
        setLoadError(null);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (preserveEdits) {
        setIsReloadingLatest(true);
      } else {
        setIsLoading(true);
      }
      setLoadError(null);
      setIsNotFound(false);
      setConfirmUnpublishOpen(false);
      setConfirmDeleteOpen(false);

      try {
        const response = await getAdminPageById(id, {
          signal: controller.signal,
        });
        if (!isMountedRef.current) return;

        const fetched = response?.data?.page || null;
        setPageRecord(fetched);
        setValues(createInitialPageFormValues(fetched));
        setFieldErrors({});
        setConflictState(null);
      } catch (error) {
        if (!isMountedRef.current || isRequestCanceled(error)) return;
        if (error?.status === 404) {
          setIsNotFound(true);
        } else {
          setLoadError(
            error?.message || t('adminPortal.pages.editor.errorFallback')
          );
        }
      } finally {
        if (isMountedRef.current) {
          setIsLoading(false);
          setIsReloadingLatest(false);
        }
      }
    },
    [id, isNew, t]
  );

  useEffect(() => {
    loadPage();
  }, [loadPage]);

  useEffect(() => {
    if (location.state?.noticeType === 'created') {
      setFeedbackNotice({
        variant: 'info',
        message: t('adminPortal.pages.editor.feedback.createdSuccess'),
      });
    }
  }, [location.state?.noticeType, t]);

  const systemProtected = !isNew && isProtectedSystemPage(pageRecord);
  const isReadOnly = !isNew && !canManagePages;
  const formDisabled = isReadOnly || isSubmitting || isDeleting;

  const publishReadiness = useMemo(
    () =>
      getPublishReadiness(
        values,
        systemProtected ? pageRecord?.slug : values.slug
      ),
    [pageRecord?.slug, systemProtected, values]
  );

  const permittedTransitions = useMemo(() => {
    if (isNew || !pageRecord?.status) return [];
    return getPermittedLifecycleTransitions(pageRecord.status);
  }, [isNew, pageRecord?.status]);

  const handleSlugChange = (event) => {
    if (formDisabled || systemProtected) return;
    const raw = event.target.value;
    setValues((prev) => ({ ...prev, slug: raw }));
    setFieldErrors((prev) => {
      if (!prev.slug) return prev;
      const next = { ...prev };
      delete next.slug;
      return next;
    });
    setFeedbackNotice(null);
  };

  const handleBilingualChange = (fieldKey, langCode, nextVal) => {
    if (formDisabled) return;
    setValues((prev) => ({
      ...prev,
      [fieldKey]: {
        ...(prev[fieldKey] || { en: '', gu: '' }),
        [langCode]: nextVal,
      },
    }));
    const errorKey = `${fieldKey}.${langCode}`;
    setFieldErrors((prev) => {
      if (!prev[errorKey]) return prev;
      const next = { ...prev };
      delete next[errorKey];
      return next;
    });
    setFeedbackNotice(null);
  };

  const handleInitiativesChange = (nextInitiatives) => {
    if (formDisabled) return;
    setValues((prev) => ({ ...prev, initiatives: nextInitiatives }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        if (k === 'initiatives' || k.startsWith('initiatives.')) {
          delete next[k];
        }
      });
      return next;
    });
    setFeedbackNotice(null);
  };

  const applyServerError = (error) => {
    const statusCode = error?.status;
    const rawMsg = error?.message || '';

    if (statusCode === 409) {
      if (/modified by another administrator/i.test(rawMsg)) {
        setConflictState({
          title: t('adminPortal.pages.editor.feedback.conflictTitle'),
          message: t('adminPortal.pages.editor.feedback.conflictMessage'),
        });
        setFeedbackNotice(null);
        return;
      }
      setFeedbackNotice({
        variant: 'error',
        message:
          rawMsg || t('adminPortal.pages.editor.feedback.duplicateSlugError'),
      });
      return;
    }

    const firstDetail = error?.details?.[0]?.message;
    setFeedbackNotice({
      variant: 'error',
      message:
        firstDetail ||
        rawMsg ||
        t('adminPortal.pages.editor.feedback.genericError'),
    });
  };

  const handleCreateSubmit = async (event) => {
    event.preventDefault();
    if (!canManagePages || isMutatingRef.current) return;

    const validation = validatePageForm(values, t, {
      isNew: true,
      isSystemPage: false,
    });
    setFieldErrors(validation.errors);
    if (!validation.isValid) {
      setFeedbackNotice({
        variant: 'error',
        message: t('adminPortal.pages.validation.summaryError'),
      });
      return;
    }

    isMutatingRef.current = true;
    setIsSubmitting(true);
    setFeedbackNotice(null);

    try {
      const payload = buildCreatePagePayload(values);
      const response = await createAdminPage(payload);
      if (!isMountedRef.current) return;

      const created = response?.data?.page;
      if (created?.id) {
        navigate(`/admin/pages/${created.id}`, {
          replace: true,
          state: { noticeType: 'created' },
        });
      }
    } catch (error) {
      if (!isMountedRef.current || isRequestCanceled(error)) return;
      applyServerError(error);
    } finally {
      isMutatingRef.current = false;
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  const submitPatch = async ({ targetStatus } = {}) => {
    if (isNew || !canManagePages || !pageRecord || isMutatingRef.current) {
      return;
    }

    const validation = validatePageForm(values, t, {
      isNew: false,
      isSystemPage: systemProtected,
    });
    setFieldErrors(validation.errors);
    if (!validation.isValid) {
      setFeedbackNotice({
        variant: 'error',
        message: t('adminPortal.pages.validation.summaryError'),
      });
      return;
    }

    if (targetStatus === 'published' && !publishReadiness.isReady) {
      setFeedbackNotice({
        variant: 'error',
        message: t('adminPortal.pages.editor.feedback.incompletePublishError'),
      });
      return;
    }

    const { hasChanges, payload } = buildUpdatePagePayload(
      values,
      pageRecord,
      { targetStatus }
    );

    if (!hasChanges) {
      setFeedbackNotice({
        variant: 'info',
        message: t('adminPortal.pages.editor.actions.noChangesNotice'),
      });
      return;
    }

    isMutatingRef.current = true;
    setIsSubmitting(true);
    setFeedbackNotice(null);
    setConflictState(null);

    const previousStatus = pageRecord.status;

    try {
      const response = await updateAdminPage(pageRecord.id, payload);
      if (!isMountedRef.current) return;

      const updatedPage = response?.data?.page || pageRecord;
      setPageRecord(updatedPage);
      setValues(createInitialPageFormValues(updatedPage));
      setFieldErrors({});
      setConfirmUnpublishOpen(false);

      const feedbackKey = resolveLifecycleFeedbackKey(
        previousStatus,
        updatedPage.status
      );
      setFeedbackNotice({
        variant: 'info',
        message: t(`adminPortal.pages.editor.feedback.${feedbackKey}`),
      });
    } catch (error) {
      if (!isMountedRef.current || isRequestCanceled(error)) return;
      setConfirmUnpublishOpen(false);
      applyServerError(error);
    } finally {
      isMutatingRef.current = false;
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  const handleSaveSubmit = (event) => {
    event.preventDefault();
    if (isNew) {
      handleCreateSubmit(event);
      return;
    }
    submitPatch();
  };

  const handleConfirmSoftDelete = async () => {
    if (
      isNew ||
      !canManagePages ||
      systemProtected ||
      !pageRecord ||
      isMutatingRef.current
    ) {
      return;
    }

    isMutatingRef.current = true;
    setIsDeleting(true);
    setFeedbackNotice(null);

    try {
      await softDeleteAdminPage(pageRecord.id);
      if (!isMountedRef.current) return;

      navigate('/admin/pages', {
        replace: true,
        state: { noticeType: 'deleted' },
      });
    } catch (error) {
      if (!isMountedRef.current || isRequestCanceled(error)) return;
      setConfirmDeleteOpen(false);
      applyServerError(error);
    } finally {
      isMutatingRef.current = false;
      if (isMountedRef.current) {
        setIsDeleting(false);
      }
    }
  };

  const inputClass = cn(
    'mt-1.5 w-full rounded-sm border border-bronze/35 bg-ivory px-3 py-2 text-sm text-charcoal focus:border-burgundy focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-burgundy disabled:cursor-not-allowed disabled:bg-sandstone/30 disabled:opacity-75'
  );

  const pageHeadingTitle = isNew
    ? t('adminPortal.pages.editor.createTitle')
    : t('adminPortal.pages.editor.editTitle');
  const pageEyebrow = isNew
    ? t('adminPortal.pages.editor.createEyebrow')
    : t('adminPortal.pages.editor.editEyebrow');
  const pageSubtitle = isNew
    ? t('adminPortal.pages.editor.createSubtitle')
    : t('adminPortal.pages.editor.editSubtitle');

  const formattedUpdated = formatDashboardTimestamp(
    pageRecord?.updatedAt,
    language
  );
  const formattedPublished = formatDashboardTimestamp(
    pageRecord?.publishedAt,
    language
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
              {pageEyebrow}
            </p>
            <h1
              className={cn(
                'mt-2 font-heading text-3xl font-semibold text-burgundy-dark',
                isGujarati && 'font-gujarati-heading'
              )}
            >
              {pageHeadingTitle}
            </h1>
            <p
              className={cn(
                'mt-2 max-w-3xl text-sm leading-relaxed text-charcoal/85 sm:text-base',
                isGujarati && 'font-gujarati-body'
              )}
            >
              {pageSubtitle}
            </p>

            {!isNew && pageRecord && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-charcoal/80">
                <Badge
                  variant={
                    STATUS_BADGE_VARIANTS[pageRecord.status] || 'default'
                  }
                  lang={language}
                >
                  {t(`adminPortal.pages.statuses.${pageRecord.status}`)}
                </Badge>

                {systemProtected && (
                  <Badge variant="solid" lang={language}>
                    {t('adminPortal.pages.list.systemBadge')}
                  </Badge>
                )}

                <Badge variant="outline">
                  {t('adminPortal.pages.editor.versionLabel')}: v
                  {pageRecord.version ?? 0}
                </Badge>

                <span>
                  {t('adminPortal.pages.editor.lastUpdatedLabel')}:{' '}
                  {formattedUpdated || '—'}
                </span>
                <span>
                  {t('adminPortal.pages.editor.publishedAtLabel')}:{' '}
                  {formattedPublished ||
                    t('adminPortal.pages.editor.notPublishedYet')}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <Link
              to="/admin/pages"
              className={cn(
                'inline-flex items-center justify-center rounded-sm border border-bronze/45 bg-ivory px-3.5 py-2 text-xs font-medium text-charcoal transition-colors hover:border-burgundy hover:text-burgundy-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy',
                isGujarati && 'font-gujarati-body'
              )}
            >
              {t('adminPortal.pages.editor.backToList')}
            </Link>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowPreview((prev) => !prev)}
            >
              {showPreview
                ? t('adminPortal.pages.editor.actions.previewToggleHide')
                : t('adminPortal.pages.editor.actions.previewToggleShow')}
            </Button>
          </div>
        </div>
      </div>

      {isReadOnly && (
        <StatusState
          variant="info"
          message={t('adminPortal.pages.editor.readOnlyNotice')}
          lang={language}
          className="rounded-sm border-bronze/30 bg-sandstone/30 p-4 sm:p-4"
        />
      )}

      {isLoading ? (
        <StatusState
          variant="loading"
          title={t('adminPortal.pages.editor.loadingTitle')}
          message={t('adminPortal.pages.editor.loadingMessage')}
          lang={language}
          className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
        />
      ) : isNotFound ? (
        <StatusState
          variant="empty"
          title={t('adminPortal.pages.editor.notFoundTitle')}
          message={t('adminPortal.pages.editor.notFoundMessage')}
          actionLabel={t('adminPortal.pages.editor.backToList')}
          onAction={() => navigate('/admin/pages')}
          lang={language}
          className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
        />
      ) : loadError ? (
        <StatusState
          variant="error"
          title={t('adminPortal.pages.editor.errorTitle')}
          message={loadError}
          actionLabel={t('adminPortal.pages.editor.retryLabel')}
          onAction={() => loadPage()}
          lang={language}
          className="rounded-sm border-bronze bg-ivory-surface heritage-card-shadow"
        />
      ) : (
        <div className="space-y-6">
          {systemProtected && (
            <StatusState
              variant="info"
              message={t('adminPortal.pages.editor.systemProtectedBanner')}
              lang={language}
              className="rounded-sm border-bronze/35 bg-sandstone/35 p-4 sm:p-4"
            />
          )}

          {conflictState && (
            <StatusState
              variant="error"
              title={conflictState.title}
              message={conflictState.message}
              actionLabel={
                isReloadingLatest
                  ? t('adminPortal.pages.editor.feedback.reloadingLatestLabel')
                  : t('adminPortal.pages.editor.feedback.reloadLatestButton')
              }
              onAction={() => loadPage({ preserveEdits: true })}
              actionDisabled={isReloadingLatest}
              lang={language}
              className="rounded-sm border-burgundy bg-ivory-surface heritage-card-shadow"
            />
          )}

          {feedbackNotice && (
            <StatusState
              variant={feedbackNotice.variant}
              message={feedbackNotice.message}
              lang={language}
              className="rounded-sm border-bronze/40 bg-ivory-surface p-4 sm:p-4"
            />
          )}

          {showPreview && (
            <PagePreviewPanel
              values={values}
              status={isNew ? 'draft' : pageRecord?.status || 'draft'}
              language={language}
              isGujarati={isGujarati}
              t={t}
            />
          )}

          <form onSubmit={handleSaveSubmit} noValidate className="space-y-6">
            {/* A. Basic Information */}
            <Card
              as="section"
              aria-labelledby="page-basic-section-heading"
              variant="default"
              padding="md"
              className="space-y-5 rounded-sm border-bronze/30 border-t-4 border-t-burgundy bg-ivory-surface heritage-card-shadow"
            >
              <div className="border-b border-bronze/20 pb-3">
                <h2
                  id="page-basic-section-heading"
                  className={cn(
                    'font-heading text-xl font-semibold text-burgundy-dark',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('adminPortal.pages.editor.sections.basic.heading')}
                </h2>
                <p className="mt-1 text-xs text-charcoal/75 sm:text-sm">
                  {t('adminPortal.pages.editor.sections.basic.subtitle')}
                </p>
              </div>

              <div>
                <label
                  htmlFor="page-slug-input"
                  className="block text-xs font-medium text-charcoal/85"
                >
                  {t('adminPortal.pages.editor.sections.basic.slugLabel')} *
                </label>
                <input
                  id="page-slug-input"
                  type="text"
                  value={values.slug}
                  disabled={formDisabled || systemProtected}
                  onChange={handleSlugChange}
                  aria-invalid={Boolean(fieldErrors.slug) || undefined}
                  className={inputClass}
                />
                <p className="mt-1 text-xs text-charcoal/70">
                  {systemProtected
                    ? t('adminPortal.pages.editor.sections.basic.slugLockedHint')
                    : t('adminPortal.pages.editor.sections.basic.slugHint')}
                </p>
                {fieldErrors.slug && (
                  <p role="alert" className="mt-1 text-xs text-burgundy">
                    {fieldErrors.slug}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="page-title-en"
                    className="block text-xs font-medium text-charcoal/85"
                  >
                    {t('adminPortal.pages.editor.sections.basic.titleEnLabel')} *
                  </label>
                  <input
                    id="page-title-en"
                    type="text"
                    value={values.title.en}
                    disabled={formDisabled}
                    onChange={(e) =>
                      handleBilingualChange('title', 'en', e.target.value)
                    }
                    aria-invalid={Boolean(fieldErrors['title.en']) || undefined}
                    className={inputClass}
                  />
                  {fieldErrors['title.en'] && (
                    <p role="alert" className="mt-1 text-xs text-burgundy">
                      {fieldErrors['title.en']}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="page-title-gu"
                    className="block text-xs font-medium text-charcoal/85"
                  >
                    {t('adminPortal.pages.editor.sections.basic.titleGuLabel')}
                  </label>
                  <input
                    id="page-title-gu"
                    type="text"
                    value={values.title.gu}
                    disabled={formDisabled}
                    onChange={(e) =>
                      handleBilingualChange('title', 'gu', e.target.value)
                    }
                    aria-invalid={Boolean(fieldErrors['title.gu']) || undefined}
                    className={cn(inputClass, 'font-gujarati-body')}
                  />
                  {fieldErrors['title.gu'] && (
                    <p role="alert" className="mt-1 text-xs text-burgundy">
                      {fieldErrors['title.gu']}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="page-subtitle-en"
                    className="block text-xs font-medium text-charcoal/85"
                  >
                    {t(
                      'adminPortal.pages.editor.sections.basic.subtitleEnLabel'
                    )}
                  </label>
                  <input
                    id="page-subtitle-en"
                    type="text"
                    value={values.subtitle.en}
                    disabled={formDisabled}
                    onChange={(e) =>
                      handleBilingualChange('subtitle', 'en', e.target.value)
                    }
                    className={inputClass}
                  />
                  {fieldErrors['subtitle.en'] && (
                    <p role="alert" className="mt-1 text-xs text-burgundy">
                      {fieldErrors['subtitle.en']}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="page-subtitle-gu"
                    className="block text-xs font-medium text-charcoal/85"
                  >
                    {t(
                      'adminPortal.pages.editor.sections.basic.subtitleGuLabel'
                    )}
                  </label>
                  <input
                    id="page-subtitle-gu"
                    type="text"
                    value={values.subtitle.gu}
                    disabled={formDisabled}
                    onChange={(e) =>
                      handleBilingualChange('subtitle', 'gu', e.target.value)
                    }
                    className={cn(inputClass, 'font-gujarati-body')}
                  />
                  {fieldErrors['subtitle.gu'] && (
                    <p role="alert" className="mt-1 text-xs text-burgundy">
                      {fieldErrors['subtitle.gu']}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="page-est-year-en"
                    className="block text-xs font-medium text-charcoal/85"
                  >
                    {t('adminPortal.pages.editor.sections.basic.estYearEnLabel')}
                  </label>
                  <input
                    id="page-est-year-en"
                    type="text"
                    value={values.establishmentYear.en}
                    disabled={formDisabled}
                    onChange={(e) =>
                      handleBilingualChange(
                        'establishmentYear',
                        'en',
                        e.target.value
                      )
                    }
                    className={inputClass}
                  />
                  {fieldErrors['establishmentYear.en'] && (
                    <p role="alert" className="mt-1 text-xs text-burgundy">
                      {fieldErrors['establishmentYear.en']}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="page-est-year-gu"
                    className="block text-xs font-medium text-charcoal/85"
                  >
                    {t('adminPortal.pages.editor.sections.basic.estYearGuLabel')}
                  </label>
                  <input
                    id="page-est-year-gu"
                    type="text"
                    value={values.establishmentYear.gu}
                    disabled={formDisabled}
                    onChange={(e) =>
                      handleBilingualChange(
                        'establishmentYear',
                        'gu',
                        e.target.value
                      )
                    }
                    className={cn(inputClass, 'font-gujarati-body')}
                  />
                  {fieldErrors['establishmentYear.gu'] && (
                    <p role="alert" className="mt-1 text-xs text-burgundy">
                      {fieldErrors['establishmentYear.gu']}
                    </p>
                  )}
                </div>
              </div>
              <p className="text-xs text-charcoal/70">
                {t('adminPortal.pages.editor.sections.basic.estYearHint')}
              </p>
            </Card>

            {/* B. Introduction & History */}
            <Card
              as="section"
              aria-labelledby="page-narrative-section-heading"
              variant="default"
              padding="md"
              className="space-y-5 rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
            >
              <div className="border-b border-bronze/20 pb-3">
                <h2
                  id="page-narrative-section-heading"
                  className={cn(
                    'font-heading text-xl font-semibold text-burgundy-dark',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('adminPortal.pages.editor.sections.narrative.heading')}
                </h2>
                <p className="mt-1 text-xs text-charcoal/75 sm:text-sm">
                  {t('adminPortal.pages.editor.sections.narrative.subtitle')}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="page-intro-en"
                    className="block text-xs font-medium text-charcoal/85"
                  >
                    {t('adminPortal.pages.editor.sections.narrative.introEnLabel')}
                  </label>
                  <textarea
                    id="page-intro-en"
                    rows={4}
                    value={values.introduction.en}
                    disabled={formDisabled}
                    onChange={(e) =>
                      handleBilingualChange('introduction', 'en', e.target.value)
                    }
                    className={inputClass}
                  />
                  {fieldErrors['introduction.en'] && (
                    <p role="alert" className="mt-1 text-xs text-burgundy">
                      {fieldErrors['introduction.en']}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="page-intro-gu"
                    className="block text-xs font-medium text-charcoal/85"
                  >
                    {t('adminPortal.pages.editor.sections.narrative.introGuLabel')}
                  </label>
                  <textarea
                    id="page-intro-gu"
                    rows={4}
                    value={values.introduction.gu}
                    disabled={formDisabled}
                    onChange={(e) =>
                      handleBilingualChange('introduction', 'gu', e.target.value)
                    }
                    className={cn(inputClass, 'font-gujarati-body')}
                  />
                  {fieldErrors['introduction.gu'] && (
                    <p role="alert" className="mt-1 text-xs text-burgundy">
                      {fieldErrors['introduction.gu']}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="page-history-en"
                    className="block text-xs font-medium text-charcoal/85"
                  >
                    {t(
                      'adminPortal.pages.editor.sections.narrative.historyEnLabel'
                    )}
                  </label>
                  <textarea
                    id="page-history-en"
                    rows={5}
                    value={values.history.en}
                    disabled={formDisabled}
                    onChange={(e) =>
                      handleBilingualChange('history', 'en', e.target.value)
                    }
                    className={inputClass}
                  />
                  {fieldErrors['history.en'] && (
                    <p role="alert" className="mt-1 text-xs text-burgundy">
                      {fieldErrors['history.en']}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="page-history-gu"
                    className="block text-xs font-medium text-charcoal/85"
                  >
                    {t(
                      'adminPortal.pages.editor.sections.narrative.historyGuLabel'
                    )}
                  </label>
                  <textarea
                    id="page-history-gu"
                    rows={5}
                    value={values.history.gu}
                    disabled={formDisabled}
                    onChange={(e) =>
                      handleBilingualChange('history', 'gu', e.target.value)
                    }
                    className={cn(inputClass, 'font-gujarati-body')}
                  />
                  {fieldErrors['history.gu'] && (
                    <p role="alert" className="mt-1 text-xs text-burgundy">
                      {fieldErrors['history.gu']}
                    </p>
                  )}
                </div>
              </div>
            </Card>

            {/* C. Vision, Mission & Values */}
            <Card
              as="section"
              aria-labelledby="page-principles-section-heading"
              variant="default"
              padding="md"
              className="space-y-5 rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
            >
              <div className="border-b border-bronze/20 pb-3">
                <h2
                  id="page-principles-section-heading"
                  className={cn(
                    'font-heading text-xl font-semibold text-burgundy-dark',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('adminPortal.pages.editor.sections.principles.heading')}
                </h2>
                <p className="mt-1 text-xs text-charcoal/75 sm:text-sm">
                  {t('adminPortal.pages.editor.sections.principles.subtitle')}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="page-vision-en"
                    className="block text-xs font-medium text-charcoal/85"
                  >
                    {t(
                      'adminPortal.pages.editor.sections.principles.visionEnLabel'
                    )}
                  </label>
                  <textarea
                    id="page-vision-en"
                    rows={3}
                    value={values.vision.en}
                    disabled={formDisabled}
                    onChange={(e) =>
                      handleBilingualChange('vision', 'en', e.target.value)
                    }
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="page-vision-gu"
                    className="block text-xs font-medium text-charcoal/85"
                  >
                    {t(
                      'adminPortal.pages.editor.sections.principles.visionGuLabel'
                    )}
                  </label>
                  <textarea
                    id="page-vision-gu"
                    rows={3}
                    value={values.vision.gu}
                    disabled={formDisabled}
                    onChange={(e) =>
                      handleBilingualChange('vision', 'gu', e.target.value)
                    }
                    className={cn(inputClass, 'font-gujarati-body')}
                  />
                </div>

                <div>
                  <label
                    htmlFor="page-mission-en"
                    className="block text-xs font-medium text-charcoal/85"
                  >
                    {t(
                      'adminPortal.pages.editor.sections.principles.missionEnLabel'
                    )}
                  </label>
                  <textarea
                    id="page-mission-en"
                    rows={3}
                    value={values.mission.en}
                    disabled={formDisabled}
                    onChange={(e) =>
                      handleBilingualChange('mission', 'en', e.target.value)
                    }
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="page-mission-gu"
                    className="block text-xs font-medium text-charcoal/85"
                  >
                    {t(
                      'adminPortal.pages.editor.sections.principles.missionGuLabel'
                    )}
                  </label>
                  <textarea
                    id="page-mission-gu"
                    rows={3}
                    value={values.mission.gu}
                    disabled={formDisabled}
                    onChange={(e) =>
                      handleBilingualChange('mission', 'gu', e.target.value)
                    }
                    className={cn(inputClass, 'font-gujarati-body')}
                  />
                </div>

                <div>
                  <label
                    htmlFor="page-values-en"
                    className="block text-xs font-medium text-charcoal/85"
                  >
                    {t(
                      'adminPortal.pages.editor.sections.principles.valuesEnLabel'
                    )}
                  </label>
                  <textarea
                    id="page-values-en"
                    rows={3}
                    value={values.values.en}
                    disabled={formDisabled}
                    onChange={(e) =>
                      handleBilingualChange('values', 'en', e.target.value)
                    }
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="page-values-gu"
                    className="block text-xs font-medium text-charcoal/85"
                  >
                    {t(
                      'adminPortal.pages.editor.sections.principles.valuesGuLabel'
                    )}
                  </label>
                  <textarea
                    id="page-values-gu"
                    rows={3}
                    value={values.values.gu}
                    disabled={formDisabled}
                    onChange={(e) =>
                      handleBilingualChange('values', 'gu', e.target.value)
                    }
                    className={cn(inputClass, 'font-gujarati-body')}
                  />
                </div>
              </div>
            </Card>

            {/* D. Initiatives */}
            <PageInitiativesEditor
              initiatives={values.initiatives}
              disabled={formDisabled}
              errors={fieldErrors}
              language={language}
              isGujarati={isGujarati}
              t={t}
              onChange={handleInitiativesChange}
            />

            {canManagePages && (
              <div className="flex flex-wrap items-center justify-end gap-3">
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={formDisabled}
                >
                  {isNew
                    ? isSubmitting
                      ? t('adminPortal.pages.editor.actions.creatingDraft')
                      : t('adminPortal.pages.editor.actions.createDraft')
                    : isSubmitting
                      ? t('adminPortal.pages.editor.actions.savingChanges')
                      : t('adminPortal.pages.editor.actions.saveChanges')}
                </Button>
              </div>
            )}
          </form>

          {/* Lifecycle Controls & Pre-Publish Checklist */}
          {!isNew && pageRecord && canManagePages && (
            <Card
              as="section"
              aria-labelledby="page-lifecycle-heading"
              variant="default"
              padding="md"
              className="space-y-5 rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-bronze/20 pb-3">
                <h2
                  id="page-lifecycle-heading"
                  className={cn(
                    'font-heading text-xl font-semibold text-burgundy-dark',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('adminPortal.pages.editor.lifecycle.heading')}
                </h2>

                <Badge
                  variant={
                    STATUS_BADGE_VARIANTS[pageRecord.status] || 'default'
                  }
                  lang={language}
                >
                  {t('adminPortal.pages.editor.lifecycle.currentStatusLabel')}:{' '}
                  {t(`adminPortal.pages.statuses.${pageRecord.status}`)}
                </Badge>
              </div>

              <div className="space-y-2 rounded-sm border border-bronze/25 bg-sandstone/25 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-charcoal">
                  {t('adminPortal.pages.editor.lifecycle.readinessHeading')}
                </p>

                {publishReadiness.isReady ? (
                  <p className="text-sm text-charcoal/85">
                    {t('adminPortal.pages.editor.lifecycle.readyMessage')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm text-burgundy-dark">
                      {t('adminPortal.pages.editor.lifecycle.missingMessage')}
                    </p>
                    <ul className="flex flex-wrap gap-2">
                      {publishReadiness.missingItems.map((item) => {
                        const labelText = t(
                          `adminPortal.pages.editor.lifecycle.fieldLabels.${item.fieldKey}`
                        );
                        const langTag = t(
                          `adminPortal.pages.editor.lifecycle.langTags.${item.langCode}`
                        );
                        return (
                          <li key={item.id}>
                            <Badge variant="accent" lang={language}>
                              {item.initiativeLabel
                                ? `${labelText} (${item.initiativeLabel}) — ${langTag}`
                                : `${labelText} — ${langTag}`}
                            </Badge>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>

              {pageRecord.status === 'archived' && (
                <p className="text-xs text-charcoal/80">
                  {t(
                    'adminPortal.pages.editor.lifecycle.archivedCannotPublishHint'
                  )}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                {permittedTransitions.includes('published') && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={formDisabled}
                    onClick={() => submitPatch({ targetStatus: 'published' })}
                  >
                    {t('adminPortal.pages.editor.lifecycle.publishAction')}
                  </Button>
                )}

                {permittedTransitions.includes('unpublished') &&
                  pageRecord.status === 'published' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={formDisabled}
                      onClick={() => setConfirmUnpublishOpen(true)}
                    >
                      {t('adminPortal.pages.editor.lifecycle.unpublishAction')}
                    </Button>
                  )}

                {permittedTransitions.includes('unpublished') &&
                  pageRecord.status === 'archived' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={formDisabled}
                      onClick={() =>
                        submitPatch({ targetStatus: 'unpublished' })
                      }
                    >
                      {t(
                        'adminPortal.pages.editor.lifecycle.restoreUnpublishedAction'
                      )}
                    </Button>
                  )}

                {permittedTransitions.includes('draft') && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={formDisabled}
                    onClick={() => submitPatch({ targetStatus: 'draft' })}
                  >
                    {t('adminPortal.pages.editor.lifecycle.restoreDraftAction')}
                  </Button>
                )}

                {permittedTransitions.includes('archived') && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={formDisabled}
                    onClick={() => submitPatch({ targetStatus: 'archived' })}
                  >
                    {t('adminPortal.pages.editor.lifecycle.archiveAction')}
                  </Button>
                )}
              </div>

              {confirmUnpublishOpen && (
                <div
                  role="alertdialog"
                  aria-modal="true"
                  aria-labelledby="confirm-unpublish-title"
                  className="space-y-3 rounded-sm border border-burgundy bg-ivory p-4"
                >
                  <p
                    id="confirm-unpublish-title"
                    className="font-semibold text-burgundy-dark"
                  >
                    {t(
                      'adminPortal.pages.editor.lifecycle.confirmUnpublishTitle'
                    )}
                  </p>
                  <p className="text-sm text-charcoal/85">
                    {t(
                      'adminPortal.pages.editor.lifecycle.confirmUnpublishMessage'
                    )}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={formDisabled}
                      onClick={() =>
                        submitPatch({ targetStatus: 'unpublished' })
                      }
                    >
                      {t(
                        'adminPortal.pages.editor.lifecycle.confirmUnpublishConfirm'
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={formDisabled}
                      onClick={() => setConfirmUnpublishOpen(false)}
                    >
                      {t('adminPortal.pages.editor.lifecycle.cancelAction')}
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          )}

          {/* Soft Delete Section */}
          {!isNew && pageRecord && canManagePages && (
            <Card
              as="section"
              aria-labelledby="page-soft-delete-heading"
              variant="sandstone"
              padding="md"
              className="space-y-4 rounded-sm border-bronze/35 bg-sandstone/30"
            >
              <h2
                id="page-soft-delete-heading"
                className={cn(
                  'font-heading text-xl font-semibold text-burgundy-dark',
                  isGujarati && 'font-gujarati-heading'
                )}
              >
                {t('adminPortal.pages.editor.deleteSection.heading')}
              </h2>

              <p className="text-sm text-charcoal/85">
                {systemProtected
                  ? t('adminPortal.pages.editor.deleteSection.systemProtectedNote')
                  : t('adminPortal.pages.editor.deleteSection.description')}
              </p>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={systemProtected || formDisabled}
                onClick={() => setConfirmDeleteOpen(true)}
              >
                {t('adminPortal.pages.editor.deleteSection.deleteButton')}
              </Button>

              {confirmDeleteOpen && !systemProtected && (
                <div
                  role="alertdialog"
                  aria-modal="true"
                  aria-labelledby="confirm-soft-delete-title"
                  className="space-y-3 rounded-sm border border-burgundy bg-ivory p-4"
                >
                  <p
                    id="confirm-soft-delete-title"
                    className="font-semibold text-burgundy-dark"
                  >
                    {t('adminPortal.pages.editor.deleteSection.confirmTitle')}
                  </p>
                  <p className="text-sm text-charcoal/85">
                    {t('adminPortal.pages.editor.deleteSection.confirmMessage')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={isDeleting}
                      onClick={handleConfirmSoftDelete}
                    >
                      {isDeleting
                        ? t('adminPortal.pages.editor.deleteSection.deletingLabel')
                        : t(
                            'adminPortal.pages.editor.deleteSection.confirmButton'
                          )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isDeleting}
                      onClick={() => setConfirmDeleteOpen(false)}
                    >
                      {t('adminPortal.pages.editor.deleteSection.cancelButton')}
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
