import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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
import {
  getAdminEnquiryById,
  updateAdminEnquiry,
} from '../../services/enquiryService.js';
import { cn } from '../../utils/cn.js';

const ENQUIRY_STATUSES = ['new', 'in_review', 'resolved', 'archived'];

const STATUS_BADGE_VARIANTS = Object.freeze({
  new: 'burgundy',
  in_review: 'accent',
  resolved: 'default',
  archived: 'outline',
});

const FIELD_CLASS =
  'mt-1.5 block w-full border border-bronze/40 bg-ivory px-3.5 py-2.5 text-sm text-charcoal focus:border-burgundy focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/30 disabled:cursor-not-allowed disabled:bg-sandstone/40';

/**
 * Single Contact Enquiry Review & Workflow Detail route (/admin/enquiries/:id).
 */
export default function AdminEnquiryDetailPage() {
  const { id } = useParams();
  const { language, isGujarati, t } = useLanguage();
  const { hasPermission } = useAuth();

  const canManageEnquiries = hasPermission(ADMIN_PERMISSIONS.ENQUIRIES_MANAGE);
  const canManageAdmins = hasPermission(ADMIN_PERMISSIONS.ADMINS_MANAGE);

  const [enquiry, setEnquiry] = useState(null);
  const [contentAdmins, setContentAdmins] = useState([]);

  const [statusValue, setStatusValue] = useState('new');
  const [adminNotesValue, setAdminNotesValue] = useState('');
  const [handledByValue, setHandledByValue] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isNotFound, setIsNotFound] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [isSaving, setIsSaving] = useState(false);
  const [isReloading, setIsReloading] = useState(false);
  const [notesError, setNotesError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [conflictState, setConflictState] = useState(null);

  const isMountedRef = useRef(true);
  const abortRef = useRef(null);
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const syncFormWithEnquiry = (record) => {
    setStatusValue(record?.status || 'new');
    setAdminNotesValue(record?.adminNotes || '');
    setHandledByValue(record?.handledBy?.id || '');
    setNotesError(null);
  };

  const loadEnquiry = useCallback(
    async ({ isReload = false } = {}) => {
      if (!id) return;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (isReload) {
        setIsReloading(true);
      } else {
        setIsLoading(true);
      }
      setLoadError(null);
      setIsNotFound(false);

      try {
        const response = await getAdminEnquiryById(id, {
          signal: controller.signal,
        });
        if (!isMountedRef.current) return;

        const fetched = response?.data?.enquiry || null;
        setEnquiry(fetched);
        syncFormWithEnquiry(fetched);
        setConflictState(null);
      } catch (error) {
        if (!isMountedRef.current || isRequestCanceled(error)) return;
        if (error?.status === 404) {
          setIsNotFound(true);
        } else {
          setLoadError(
            error?.message || t('adminPortal.enquiries.detail.errorFallback')
          );
        }
      } finally {
        if (isMountedRef.current) {
          setIsLoading(false);
          setIsReloading(false);
        }
      }
    },
    [id, t]
  );

  useEffect(() => {
    loadEnquiry();
  }, [loadEnquiry]);

  useEffect(() => {
    if (!canManageAdmins) {
      setContentAdmins([]);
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
        setContentAdmins(
          Array.isArray(res?.data?.admins) ? res.data.admins : []
        );
      })
      .catch(() => {
        // Non-blocking fallback.
      });

    return () => controller.abort();
  }, [canManageAdmins]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canManageEnquiries || !enquiry || isSubmittingRef.current) return;

    const trimmedNotes = adminNotesValue.trim();
    if (trimmedNotes.length > 2000) {
      setNotesError(t('adminPortal.enquiries.detail.notesMaxError'));
      return;
    }
    setNotesError(null);

    const payload = {};
    if (typeof enquiry.version === 'number') {
      payload.expectedVersion = enquiry.version;
    }

    if (statusValue !== enquiry.status) {
      payload.status = statusValue;
    }

    const baselineNotes = (enquiry.adminNotes || '').trim();
    if (trimmedNotes !== baselineNotes) {
      payload.adminNotes = trimmedNotes;
    }

    const baselineHandlerId = enquiry.handledBy?.id || '';
    if (canManageAdmins && handledByValue !== baselineHandlerId) {
      payload.handledBy = handledByValue || null;
    }

    const hasChanges = Object.keys(payload).some(
      (key) => key !== 'expectedVersion'
    );
    if (!hasChanges) {
      setFeedback({
        variant: 'info',
        message: t('adminPortal.enquiries.detail.noChangesNotice'),
      });
      return;
    }

    isSubmittingRef.current = true;
    setIsSaving(true);
    setFeedback(null);
    setConflictState(null);

    try {
      const response = await updateAdminEnquiry(enquiry.id, payload);
      if (!isMountedRef.current) return;

      const updated = response?.data?.enquiry || null;
      setEnquiry(updated);
      syncFormWithEnquiry(updated);
      setFeedback({
        variant: 'info',
        message: t('adminPortal.enquiries.detail.updatedSuccess'),
      });
    } catch (error) {
      if (!isMountedRef.current) return;

      if (error?.status === 409) {
        setConflictState({
          message:
            error?.message ||
            t('adminPortal.enquiries.detail.conflictMessage'),
        });
      } else {
        setFeedback({
          variant: 'error',
          message:
            error?.message || t('adminPortal.enquiries.detail.errorFallback'),
        });
      }
    } finally {
      isSubmittingRef.current = false;
      if (isMountedRef.current) {
        setIsSaving(false);
      }
    }
  };

  if (isLoading) {
    return (
      <StatusState
        variant="loading"
        lang={isGujarati ? 'gu' : 'en'}
        title={t('adminPortal.enquiries.detail.loadingTitle')}
        message={t('adminPortal.enquiries.detail.loadingMessage')}
      />
    );
  }

  if (isNotFound) {
    return (
      <StatusState
        variant="empty"
        lang={isGujarati ? 'gu' : 'en'}
        title={t('adminPortal.enquiries.detail.notFoundTitle')}
        message={t('adminPortal.enquiries.detail.notFoundMessage')}
      >
        <Link
          to="/admin/enquiries"
          className="inline-flex items-center border border-bronze/40 bg-ivory px-3 py-1.5 text-xs font-medium text-charcoal hover:border-bronze"
        >
          {t('adminPortal.enquiries.detail.backToList')}
        </Link>
      </StatusState>
    );
  }

  if (loadError) {
    return (
      <StatusState
        variant="error"
        lang={isGujarati ? 'gu' : 'en'}
        title={t('adminPortal.enquiries.detail.errorTitle')}
        message={loadError}
        actionLabel={t('adminPortal.enquiries.detail.retryLabel')}
        onAction={() => loadEnquiry()}
      />
    );
  }

  const formDisabled = !canManageEnquiries || isSaving || isReloading;

  return (
    <div
      lang={isGujarati ? 'gu' : 'en'}
      className={cn('space-y-6', isGujarati && 'font-gujarati-body')}
    >
      <div className="flex flex-col gap-3 border-b border-bronze/25 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            to="/admin/enquiries"
            className="text-xs font-medium text-burgundy underline-offset-4 hover:underline"
          >
            ← {t('adminPortal.enquiries.detail.backToList')}
          </Link>
          <p className="mt-3 text-xs font-medium uppercase tracking-[0.2em] text-bronze">
            {t('adminPortal.enquiries.detail.eyebrow')}
          </p>
          <h1
            className={cn(
              'mt-1 text-2xl font-semibold text-charcoal sm:text-3xl',
              isGujarati ? 'font-gujarati-heading' : 'font-heading'
            )}
          >
            {t('adminPortal.enquiries.detail.title')}
          </h1>
          <p className="mt-1 text-sm text-charcoal/80">
            {t('adminPortal.enquiries.detail.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={STATUS_BADGE_VARIANTS[enquiry?.status] || 'default'}>
            {t(`adminPortal.enquiries.statuses.${enquiry?.status || 'new'}`)}
          </Badge>
          <Badge variant="outline">
            {t('adminPortal.enquiries.detail.versionLabel')}:{' '}
            {enquiry?.version ?? 0}
          </Badge>
        </div>
      </div>

      {!canManageEnquiries && (
        <StatusState
          variant="info"
          title={t('adminPortal.enquiries.detail.readOnlyNotice')}
        />
      )}

      {conflictState && (
        <StatusState
          variant="error"
          title={t('adminPortal.enquiries.detail.conflictTitle')}
          message={t('adminPortal.enquiries.detail.conflictMessage')}
          actionLabel={
            isReloading
              ? t('adminPortal.enquiries.detail.reloadingLabel')
              : t('adminPortal.enquiries.detail.reloadLatestButton')
          }
          actionDisabled={isReloading}
          onAction={() => loadEnquiry({ isReload: true })}
        />
      )}

      {feedback && (
        <StatusState variant={feedback.variant} title={feedback.message} />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Visitor Submission Details */}
        <Card padding="lg" className="space-y-4 lg:col-span-7">
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-charcoal/65">
                {t('adminPortal.enquiries.detail.senderLabel')}
              </dt>
              <dd className="mt-1 text-sm font-medium text-charcoal">
                {enquiry?.fullName}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-charcoal/65">
                {t('adminPortal.enquiries.detail.emailLabel')}
              </dt>
              <dd className="mt-1 text-sm text-charcoal break-all">
                {enquiry?.email}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-charcoal/65">
                {t('adminPortal.enquiries.detail.phoneLabel')}
              </dt>
              <dd className="mt-1 text-sm text-charcoal">
                {enquiry?.phone || t('adminPortal.enquiries.detail.notProvided')}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-charcoal/65">
                {t('adminPortal.enquiries.detail.submittedAtLabel')}
              </dt>
              <dd className="mt-1 text-sm text-charcoal">
                {formatDashboardTimestamp(enquiry?.createdAt, language)}
              </dd>
            </div>
          </dl>

          <div className="border-t border-bronze/20 pt-4">
            <h2 className="text-xs font-medium uppercase tracking-wide text-charcoal/65">
              {t('adminPortal.enquiries.detail.subjectLabel')}
            </h2>
            <p className="mt-1 text-base font-semibold text-charcoal">
              {enquiry?.subject}
            </p>
          </div>

          <div className="border-t border-bronze/20 pt-4">
            <h2 className="text-xs font-medium uppercase tracking-wide text-charcoal/65">
              {t('adminPortal.enquiries.detail.messageLabel')}
            </h2>
            <div className="mt-2 whitespace-pre-wrap border border-bronze/20 bg-sandstone/20 p-4 text-sm leading-relaxed text-charcoal">
              {enquiry?.message}
            </div>
          </div>
        </Card>

        {/* Workflow & Assignment Controls */}
        <Card padding="lg" className="lg:col-span-5">
          <h2
            className={cn(
              'text-lg font-semibold text-charcoal border-b border-bronze/20 pb-3',
              isGujarati ? 'font-gujarati-heading' : 'font-heading'
            )}
          >
            {t('adminPortal.enquiries.detail.workflowHeading')}
          </h2>

          <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="enquiry-status-select"
                className="block text-sm font-medium text-charcoal"
              >
                {t('adminPortal.enquiries.detail.statusFieldLabel')}
              </label>
              <select
                id="enquiry-status-select"
                disabled={formDisabled}
                value={statusValue}
                onChange={(e) => {
                  setStatusValue(e.target.value);
                  setFeedback(null);
                }}
                className={FIELD_CLASS}
              >
                {ENQUIRY_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {t(`adminPortal.enquiries.statuses.${status}`)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="enquiry-handler-select"
                className="block text-sm font-medium text-charcoal"
              >
                {t('adminPortal.enquiries.detail.handlerFieldLabel')}
              </label>
              {canManageAdmins ? (
                <select
                  id="enquiry-handler-select"
                  disabled={formDisabled}
                  value={handledByValue}
                  onChange={(e) => {
                    setHandledByValue(e.target.value);
                    setFeedback(null);
                  }}
                  className={FIELD_CLASS}
                >
                  <option value="">
                    {t('adminPortal.enquiries.detail.unassignedLabel')}
                  </option>
                  {contentAdmins.map((admin) => (
                    <option key={admin.id} value={admin.id}>
                      {admin.fullName} ({admin.email})
                    </option>
                  ))}
                  {enquiry?.handledBy &&
                    !contentAdmins.some((a) => a.id === enquiry.handledBy.id) && (
                      <option value={enquiry.handledBy.id}>
                        {enquiry.handledBy.fullName} ({enquiry.handledBy.email})
                      </option>
                    )}
                </select>
              ) : (
                <>
                  <p className="mt-1.5 border border-bronze/20 bg-sandstone/30 px-3.5 py-2.5 text-sm text-charcoal">
                    {enquiry?.handledBy
                      ? `${enquiry.handledBy.fullName} (${enquiry.handledBy.email})`
                      : t('adminPortal.enquiries.detail.unassignedLabel')}
                  </p>
                  <p className="mt-1 text-xs text-charcoal/70">
                    {t('adminPortal.enquiries.detail.assignmentSuperAdminOnlyHint')}
                  </p>
                </>
              )}
            </div>

            <div>
              <label
                htmlFor="enquiry-admin-notes"
                className="block text-sm font-medium text-charcoal"
              >
                {t('adminPortal.enquiries.detail.notesFieldLabel')}
              </label>
              <textarea
                id="enquiry-admin-notes"
                rows={5}
                disabled={formDisabled}
                value={adminNotesValue}
                onChange={(e) => {
                  setAdminNotesValue(e.target.value);
                  setNotesError(null);
                  setFeedback(null);
                }}
                placeholder={t('adminPortal.enquiries.detail.notesPlaceholder')}
                className={FIELD_CLASS}
              />
              {notesError && (
                <p role="alert" className="mt-1 text-xs text-burgundy">
                  {notesError}
                </p>
              )}
            </div>

            {canManageEnquiries && (
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isReloading || isSaving}
                  onClick={() => loadEnquiry({ isReload: true })}
                >
                  {isReloading
                    ? t('adminPortal.enquiries.detail.reloadingLabel')
                    : t('adminPortal.enquiries.detail.reloadLatestButton')}
                </Button>
                <Button type="submit" size="sm" disabled={formDisabled}>
                  {isSaving
                    ? t('adminPortal.enquiries.detail.savingButton')
                    : t('adminPortal.enquiries.detail.saveButton')}
                </Button>
              </div>
            )}
          </form>
        </Card>
      </div>
    </div>
  );
}
