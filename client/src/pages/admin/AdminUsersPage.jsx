import { useCallback, useEffect, useRef, useState } from 'react';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { ADMIN_PERMISSIONS, ADMIN_ROLES } from '../../constants/rbac.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  createAdminUser,
  fetchAdminUsers,
  fetchSystemRoles,
  initiateAdminPasswordReset,
  resendAdminSetupInvite,
  updateAdminUser,
} from '../../services/adminsService.js';
import {
  formatDashboardTimestamp,
  isRequestCanceled,
} from '../../services/dashboardService.js';
import { cn } from '../../utils/cn.js';

const ROLE_OPTIONS = Object.values(ADMIN_ROLES);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INPUT_CLASS =
  'mt-1 block w-full border border-bronze/40 bg-ivory px-3 py-2 text-sm text-charcoal focus:border-burgundy focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/30 disabled:cursor-not-allowed disabled:bg-sandstone/40';

function resolveAdminRoleKey(role) {
  if (!role) return '';
  if (typeof role === 'string') return role;
  return typeof role.name === 'string' ? role.name : typeof role.key === 'string' ? role.key : '';
}

function resolveBilingualOrText(value, resolveField, fallback = '') {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    const resolved = resolveField(value, '');
    return resolved.text || fallback;
  }
  return fallback;
}

/**
 * Administrator Management & System Roles Reference (/admin/admins).
 */
export default function AdminUsersPage() {
  const { language, isGujarati, t, resolveField } = useLanguage();
  const { admin: currentAdmin, hasPermission } = useAuth();
  const canReadRoles = hasPermission(ADMIN_PERMISSIONS.ROLES_READ);

  const [admins, setAdmins] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [roles, setRoles] = useState([]);
  const [rolesError, setRolesError] = useState(null);

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [onboardingFilter, setOnboardingFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  // Create form state
  const [createFullName, setCreateFullName] = useState('');
  const [createEmail, setCreateEmail] = useState('');
  const [createRole, setCreateRole] = useState(ADMIN_ROLES.CONTENT_ADMIN);
  const [createError, setCreateError] = useState(null);
  const [isCreating, setIsCreating] = useState(false);

  // Inline edit & row action state
  const [editingId, setEditingId] = useState(null);
  const [editFullName, setEditFullName] = useState('');
  const [editRole, setEditRole] = useState(ADMIN_ROLES.CONTENT_ADMIN);
  const [editIsActive, setEditIsActive] = useState(true);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [resendingId, setResendingId] = useState(null);
  const [confirmResetId, setConfirmResetId] = useState(null);
  const [resettingId, setResettingId] = useState(null);

  const [feedback, setFeedback] = useState(null);

  const isMountedRef = useRef(true);
  const abortRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const loadAdmins = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);

    try {
      const response = await fetchAdminUsers(
        {
          page: currentPage,
          limit: 10,
          role: roleFilter || undefined,
          isActive: activeFilter || undefined,
          onboardingStatus: onboardingFilter || undefined,
          search: appliedSearch || undefined,
        },
        { signal: controller.signal }
      );
      if (!isMountedRef.current) return;

      setAdmins(Array.isArray(response?.data?.admins) ? response.data.admins : []);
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
      setLoadError(error?.message || t('adminPortal.admins.errorFallback'));
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [
    activeFilter,
    appliedSearch,
    currentPage,
    onboardingFilter,
    roleFilter,
    t,
  ]);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  useEffect(() => {
    if (!canReadRoles) return;
    const controller = new AbortController();
    setRolesError(null);

    fetchSystemRoles({ signal: controller.signal })
      .then((res) => {
        if (!isMountedRef.current) return;
        setRoles(Array.isArray(res?.data?.roles) ? res.data.roles : []);
      })
      .catch((error) => {
        if (!isMountedRef.current || isRequestCanceled(error)) return;
        setRolesError(
          error?.message || t('adminPortal.admins.rolesReference.loadError')
        );
      });

    return () => controller.abort();
  }, [canReadRoles, t]);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    setAppliedSearch(searchInput.trim());
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setRoleFilter('');
    setActiveFilter('');
    setOnboardingFilter('');
    setCurrentPage(1);
  };

  const handleCreateAdmin = async (event) => {
    event.preventDefault();
    if (isCreating) return;

    const trimmedName = createFullName.trim();
    const trimmedEmail = createEmail.trim().toLowerCase();

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      setCreateError(t('adminPortal.admins.createSection.validationName'));
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail) || trimmedEmail.length > 254) {
      setCreateError(t('adminPortal.admins.createSection.validationEmail'));
      return;
    }

    setCreateError(null);
    setFeedback(null);
    setIsCreating(true);

    try {
      await createAdminUser({
        fullName: trimmedName,
        email: trimmedEmail,
        role: createRole,
      });
      if (!isMountedRef.current) return;

      setCreateFullName('');
      setCreateEmail('');
      setCreateRole(ADMIN_ROLES.CONTENT_ADMIN);
      setFeedback({
        variant: 'info',
        message: t('adminPortal.admins.createSection.createdSuccess'),
      });
      setCurrentPage(1);
      await loadAdmins();
    } catch (error) {
      if (!isMountedRef.current) return;
      setCreateError(error?.message || t('adminPortal.admins.errorFallback'));
    } finally {
      if (isMountedRef.current) {
        setIsCreating(false);
      }
    }
  };

  const beginEdit = (admin) => {
    setEditingId(admin.id);
    setEditFullName(admin.fullName || '');
    setEditRole(resolveAdminRoleKey(admin.role) || ADMIN_ROLES.CONTENT_ADMIN);
    setEditIsActive(Boolean(admin.isActive));
    setConfirmResetId(null);
    setFeedback(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const handleSaveEdit = async (adminId) => {
    if (isSavingEdit) return;
    const trimmedName = editFullName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 120) {
      setFeedback({
        variant: 'error',
        message: t('adminPortal.admins.createSection.validationName'),
      });
      return;
    }

    setIsSavingEdit(true);
    setFeedback(null);

    try {
      await updateAdminUser(adminId, {
        fullName: trimmedName,
        role: editRole,
        isActive: editIsActive,
      });
      if (!isMountedRef.current) return;

      setEditingId(null);
      setFeedback({
        variant: 'info',
        message: t('adminPortal.admins.directory.updatedSuccess'),
      });
      await loadAdmins();
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.admins.errorFallback'),
      });
    } finally {
      if (isMountedRef.current) {
        setIsSavingEdit(false);
      }
    }
  };

  const handleResendSetup = async (adminId) => {
    if (resendingId) return;
    setResendingId(adminId);
    setFeedback(null);

    try {
      await resendAdminSetupInvite(adminId);
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'info',
        message: t('adminPortal.admins.directory.resentSuccess'),
      });
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.admins.errorFallback'),
      });
    } finally {
      if (isMountedRef.current) {
        setResendingId(null);
      }
    }
  };

  const handleConfirmResetPassword = async (adminId) => {
    if (resettingId) return;
    setResettingId(adminId);
    setFeedback(null);

    try {
      await initiateAdminPasswordReset(adminId);
      if (!isMountedRef.current) return;
      setConfirmResetId(null);
      setFeedback({
        variant: 'info',
        message: t('adminPortal.admins.directory.resetSentSuccess'),
      });
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.admins.errorFallback'),
      });
    } finally {
      if (isMountedRef.current) {
        setResettingId(null);
      }
    }
  };

  const hasFilters = Boolean(
    appliedSearch || roleFilter || activeFilter || onboardingFilter
  );
  const totalPages = Math.max(1, pagination.totalPages || 1);

  return (
    <div
      lang={isGujarati ? 'gu' : 'en'}
      className={cn('space-y-6', isGujarati && 'font-gujarati-body')}
    >
      <div className="border-b border-bronze/25 pb-5">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-bronze">
          {t('adminPortal.admins.eyebrow')}
        </p>
        <h1
          className={cn(
            'mt-2 text-2xl font-semibold text-charcoal sm:text-3xl',
            isGujarati ? 'font-gujarati-heading' : 'font-heading'
          )}
        >
          {t('adminPortal.admins.title')}
        </h1>
        <p className="mt-1 text-sm text-charcoal/80">
          {t('adminPortal.admins.subtitle')}
        </p>
      </div>

      {feedback && (
        <StatusState variant={feedback.variant} title={feedback.message} />
      )}

      {/* Invite New Administrator */}
      <Card padding="lg" className="space-y-4">
        <div className="border-b border-bronze/20 pb-3">
          <h2
            className={cn(
              'text-lg font-semibold text-charcoal',
              isGujarati ? 'font-gujarati-heading' : 'font-heading'
            )}
          >
            {t('adminPortal.admins.createSection.heading')}
          </h2>
          <p className="mt-1 text-xs text-charcoal/75">
            {t('adminPortal.admins.createSection.subtitle')}
          </p>
        </div>

        <form
          onSubmit={handleCreateAdmin}
          noValidate
          className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end"
        >
          <div className="md:col-span-4">
            <label
              htmlFor="create-admin-fullname"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.admins.createSection.fullNameLabel')}
            </label>
            <input
              id="create-admin-fullname"
              type="text"
              disabled={isCreating}
              value={createFullName}
              onChange={(e) => {
                setCreateFullName(e.target.value);
                setCreateError(null);
              }}
              className={INPUT_CLASS}
            />
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="create-admin-email"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.admins.createSection.emailLabel')}
            </label>
            <input
              id="create-admin-email"
              type="email"
              disabled={isCreating}
              value={createEmail}
              onChange={(e) => {
                setCreateEmail(e.target.value);
                setCreateError(null);
              }}
              className={INPUT_CLASS}
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="create-admin-role"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.admins.createSection.roleLabel')}
            </label>
            <select
              id="create-admin-role"
              disabled={isCreating}
              value={createRole}
              onChange={(e) => setCreateRole(e.target.value)}
              className={INPUT_CLASS}
            >
              {ROLE_OPTIONS.map((roleKey) => (
                <option key={roleKey} value={roleKey}>
                  {t(`adminPortal.roles.${roleKey}`)}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <Button type="submit" size="sm" disabled={isCreating} className="w-full">
              {isCreating
                ? t('adminPortal.admins.createSection.submittingButton')
                : t('adminPortal.admins.createSection.submitButton')}
            </Button>
          </div>
        </form>

        {createError && (
          <p role="alert" className="text-xs text-burgundy">
            {createError}
          </p>
        )}
      </Card>

      {/* Filters & Administrator Directory */}
      <Card padding="lg" className="space-y-4">
        <div className="border-b border-bronze/20 pb-3">
          <h2
            className={cn(
              'text-lg font-semibold text-charcoal',
              isGujarati ? 'font-gujarati-heading' : 'font-heading'
            )}
          >
            {t('adminPortal.admins.directory.heading')}
          </h2>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end"
        >
          <div className="md:col-span-4">
            <label
              htmlFor="admins-search-input"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.admins.filters.searchLabel')}
            </label>
            <input
              id="admins-search-input"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('adminPortal.admins.filters.searchPlaceholder')}
              className={INPUT_CLASS}
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="admins-role-filter"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.admins.filters.roleLabel')}
            </label>
            <select
              id="admins-role-filter"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setCurrentPage(1);
              }}
              className={INPUT_CLASS}
            >
              <option value="">{t('adminPortal.admins.filters.allRoles')}</option>
              {ROLE_OPTIONS.map((roleKey) => (
                <option key={roleKey} value={roleKey}>
                  {t(`adminPortal.roles.${roleKey}`)}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="admins-active-filter"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.admins.filters.statusLabel')}
            </label>
            <select
              id="admins-active-filter"
              value={activeFilter}
              onChange={(e) => {
                setActiveFilter(e.target.value);
                setCurrentPage(1);
              }}
              className={INPUT_CLASS}
            >
              <option value="">{t('adminPortal.admins.filters.allStatuses')}</option>
              <option value="true">{t('adminPortal.admins.filters.activeOnly')}</option>
              <option value="false">{t('adminPortal.admins.filters.inactiveOnly')}</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="admins-onboarding-filter"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.admins.filters.onboardingLabel')}
            </label>
            <select
              id="admins-onboarding-filter"
              value={onboardingFilter}
              onChange={(e) => {
                setOnboardingFilter(e.target.value);
                setCurrentPage(1);
              }}
              className={INPUT_CLASS}
            >
              <option value="">
                {t('adminPortal.admins.filters.allOnboarding')}
              </option>
              <option value="pending">
                {t('adminPortal.admins.filters.onboardingPending')}
              </option>
              <option value="completed">
                {t('adminPortal.admins.filters.onboardingCompleted')}
              </option>
            </select>
          </div>

          <div className="flex flex-wrap gap-2 md:col-span-2 md:justify-end">
            <Button type="submit" size="sm">
              {t('adminPortal.admins.filters.searchButton')}
            </Button>
            {hasFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetFilters}
              >
                {t('adminPortal.admins.filters.resetFilters')}
              </Button>
            )}
          </div>
        </form>

        {isLoading ? (
          <StatusState
            variant="loading"
            title={t('adminPortal.admins.loadingTitle')}
            message={t('adminPortal.admins.loadingMessage')}
          />
        ) : loadError ? (
          <StatusState
            variant="error"
            title={t('adminPortal.admins.errorTitle')}
            message={loadError}
            actionLabel={t('adminPortal.admins.retryLabel')}
            onAction={loadAdmins}
          />
        ) : admins.length === 0 ? (
          <StatusState
            variant="empty"
            title={t('adminPortal.admins.emptyTitle')}
            message={t('adminPortal.admins.emptyMessage')}
            actionLabel={
              hasFilters ? t('adminPortal.admins.filters.resetFilters') : undefined
            }
            onAction={hasFilters ? handleResetFilters : undefined}
          />
        ) : (
          <div className="space-y-3">
            {admins.map((admin) => {
              const isSelf = Boolean(currentAdmin?.id && admin.id === currentAdmin.id);
              const isEditing = editingId === admin.id;
              const isPending = admin.onboardingStatus === 'pending';
              const roleKey = resolveAdminRoleKey(admin.role);
              const roleLabel =
                admin.role && typeof admin.role === 'object' && admin.role.displayName
                  ? resolveBilingualOrText(admin.role.displayName, resolveField, roleKey)
                  : roleKey
                    ? t(`adminPortal.roles.${roleKey}`)
                    : '—';

              return (
                <div
                  key={admin.id}
                  className="border border-bronze/25 bg-sandstone/15 p-4 space-y-3"
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-charcoal">
                          {typeof admin.fullName === 'string' ? admin.fullName : ''}
                        </span>
                        <Badge variant="burgundy">{roleLabel}</Badge>
                        <Badge variant={admin.isActive ? 'accent' : 'outline'}>
                          {admin.isActive
                            ? t('adminPortal.admins.directory.activeBadge')
                            : t('adminPortal.admins.directory.inactiveBadge')}
                        </Badge>
                        <Badge variant="default">
                          {isPending
                            ? t('adminPortal.admins.directory.pendingBadge')
                            : t('adminPortal.admins.directory.completedBadge')}
                        </Badge>
                        {isSelf && (
                          <Badge variant="outline">
                            {t('adminPortal.admins.directory.selfBadge')}
                          </Badge>
                        )}
                      </div>

                      <p className="text-xs text-charcoal/80">{admin.email}</p>
                      <p className="text-xs text-charcoal/65">
                        {t('adminPortal.admins.directory.lastLoginLabel')}:{' '}
                        {admin.lastLoginAt
                          ? formatDashboardTimestamp(admin.lastLoginAt, language)
                          : t('adminPortal.admins.directory.neverLoggedIn')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!isEditing && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => beginEdit(admin)}
                        >
                          {t('adminPortal.admins.directory.editButton')}
                        </Button>
                      )}

                      {admin.isActive && isPending && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={resendingId === admin.id}
                          onClick={() => handleResendSetup(admin.id)}
                        >
                          {resendingId === admin.id
                            ? t('adminPortal.admins.directory.resendingLabel')
                            : t('adminPortal.admins.directory.resendSetupButton')}
                        </Button>
                      )}

                      {admin.isActive && !isPending && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setConfirmResetId(
                              confirmResetId === admin.id ? null : admin.id
                            )
                          }
                        >
                          {t('adminPortal.admins.directory.resetPasswordButton')}
                        </Button>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <div className="grid grid-cols-1 gap-3 border-t border-bronze/20 pt-3 md:grid-cols-12 md:items-end">
                      <div className="md:col-span-4">
                        <label
                          htmlFor={`edit-name-${admin.id}`}
                          className="block text-xs font-medium text-charcoal"
                        >
                          {t('adminPortal.admins.directory.fullNameLabel')}
                        </label>
                        <input
                          id={`edit-name-${admin.id}`}
                          type="text"
                          disabled={isSavingEdit}
                          value={editFullName}
                          onChange={(e) => setEditFullName(e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div className="md:col-span-3">
                        <label
                          htmlFor={`edit-role-${admin.id}`}
                          className="block text-xs font-medium text-charcoal"
                        >
                          {t('adminPortal.admins.directory.roleLabel')}
                        </label>
                        <select
                          id={`edit-role-${admin.id}`}
                          disabled={isSavingEdit}
                          value={editRole}
                          onChange={(e) => setEditRole(e.target.value)}
                          className={INPUT_CLASS}
                        >
                          {ROLE_OPTIONS.map((roleKey) => (
                            <option key={roleKey} value={roleKey}>
                              {t(`adminPortal.roles.${roleKey}`)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center gap-2 pb-2 md:col-span-2">
                        <input
                          id={`edit-active-${admin.id}`}
                          type="checkbox"
                          disabled={isSavingEdit}
                          checked={editIsActive}
                          onChange={(e) => setEditIsActive(e.target.checked)}
                          className="h-4 w-4 accent-burgundy"
                        />
                        <label
                          htmlFor={`edit-active-${admin.id}`}
                          className="text-xs font-medium text-charcoal"
                        >
                          {t('adminPortal.admins.directory.activeCheckboxLabel')}
                        </label>
                      </div>

                      <div className="flex items-center justify-end gap-2 md:col-span-3">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isSavingEdit}
                          onClick={cancelEdit}
                        >
                          {t('adminPortal.admins.directory.cancelEditButton')}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={isSavingEdit}
                          onClick={() => handleSaveEdit(admin.id)}
                        >
                          {isSavingEdit
                            ? t('adminPortal.admins.directory.savingEditLabel')
                            : t('adminPortal.admins.directory.saveEditButton')}
                        </Button>
                      </div>
                    </div>
                  )}

                  {confirmResetId === admin.id && (
                    <div
                      role="region"
                      aria-label={t('adminPortal.admins.directory.confirmResetTitle')}
                      className="border border-burgundy/40 bg-ivory p-3 space-y-2"
                    >
                      <p className="text-xs font-semibold text-charcoal">
                        {t('adminPortal.admins.directory.confirmResetTitle')}
                      </p>
                      <p className="text-xs text-charcoal/80">
                        {t('adminPortal.admins.directory.confirmResetMessage')}
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={resettingId === admin.id}
                          onClick={() => handleConfirmResetPassword(admin.id)}
                        >
                          {resettingId === admin.id
                            ? t('adminPortal.admins.directory.sendingResetLabel')
                            : t('adminPortal.admins.directory.confirmResetButton')}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={resettingId === admin.id}
                          onClick={() => setConfirmResetId(null)}
                        >
                          {t('adminPortal.admins.directory.cancelEditButton')}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            <nav
              aria-label={t('adminPortal.admins.paginationLabel')}
              className="flex flex-wrap items-center justify-between gap-3 border-t border-bronze/20 pt-3 text-xs text-charcoal"
            >
              <p className="text-charcoal/75">
                {t('adminPortal.admins.pageOf')} {pagination.page} / {totalPages}{' '}
                · {t('adminPortal.admins.totalLabel')}: {pagination.total}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  {t('adminPortal.admins.previousPage')}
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
                  {t('adminPortal.admins.nextPage')}
                </Button>
              </div>
            </nav>
          </div>
        )}
      </Card>

      {/* System Roles & Permissions Reference */}
      {canReadRoles && (
        <Card padding="lg" className="space-y-4">
          <div className="border-b border-bronze/20 pb-3">
            <h2
              className={cn(
                'text-lg font-semibold text-charcoal',
                isGujarati ? 'font-gujarati-heading' : 'font-heading'
              )}
            >
              {t('adminPortal.admins.rolesReference.heading')}
            </h2>
            <p className="mt-1 text-xs text-charcoal/75">
              {t('adminPortal.admins.rolesReference.subtitle')}
            </p>
          </div>

          {rolesError ? (
            <StatusState variant="error" title={rolesError} />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {roles.map((roleDoc) => {
                const roleCode = roleDoc.key || roleDoc.name || '';
                const roleHeading = roleDoc.displayName
                  ? resolveBilingualOrText(roleDoc.displayName, resolveField, roleCode)
                  : typeof roleDoc.name === 'string'
                    ? roleDoc.name
                    : roleCode;
                const roleDescription = resolveBilingualOrText(
                  roleDoc.description,
                  resolveField,
                  ''
                );
                const rolePermissions = Array.isArray(roleDoc.permissions)
                  ? roleDoc.permissions.filter((perm) => typeof perm === 'string')
                  : [];

                return (
                  <div
                    key={roleDoc.id || roleCode}
                    className="border border-bronze/25 bg-sandstone/15 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-charcoal">
                        {roleHeading}
                      </h3>
                      <Badge variant="outline">{roleCode}</Badge>
                    </div>
                    {roleDescription && (
                      <p className="text-xs text-charcoal/80">
                        {roleDescription}
                      </p>
                    )}
                    <p className="pt-1 text-[11px] font-medium uppercase tracking-wide text-charcoal/65">
                      {t('adminPortal.admins.rolesReference.permissionsLabel')}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {rolePermissions.map((perm) => (
                        <Badge key={perm} variant="default">
                          {perm}
                        </Badge>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
