import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminAuthShell } from '../../components/admin/AdminAuthShell.jsx';
import { PasswordField } from '../../components/admin/PasswordField.jsx';
import { PasswordRequirementsList } from '../../components/admin/PasswordRequirementsList.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  changeAdminPassword,
  fetchCurrentAdmin,
} from '../../services/authService.js';
import { validateChangePasswordForm } from '../../utils/authValidation.js';
import { cn } from '../../utils/cn.js';

function formatLoginTimestamp(rawValue, language) {
  if (!rawValue) return null;
  const parsed = new Date(rawValue);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat(language === 'gu' ? 'gu-IN' : 'en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed);
}

export default function AdminAccountPage() {
  const { language, isGujarati, t, resolveField } = useLanguage();
  const { admin, permissions, logout, updateAdminState, clearSession } = useAuth();
  const navigate = useNavigate();

  const [isRefreshingProfile, setIsRefreshingProfile] = useState(true);
  const [profileWarning, setProfileWarning] = useState(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [values, setValues] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);

  useEffect(() => {
    let active = true;

    fetchCurrentAdmin()
      .then((result) => {
        if (!active) return;
        if (result?.data?.admin) {
          updateAdminState(result.data.admin);
        }
        setProfileWarning(null);
      })
      .catch(() => {
        if (!active) return;
        setProfileWarning(t('adminAuth.account.profileRefreshError'));
      })
      .finally(() => {
        if (active) {
          setIsRefreshingProfile(false);
        }
      });

    return () => {
      active = false;
    };
  }, [t, updateAdminState]);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);

    const outcome = await logout();
    navigate('/admin/login', {
      replace: true,
      state: {
        noticeType: outcome.serverRevoked
          ? 'loggedOut'
          : 'logoutNetworkWarning',
      },
    });
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
    if (serverError) {
      setServerError(null);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const validationErrors = validateChangePasswordForm(values, t);
    setErrors(validationErrors);
    setServerError(null);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);

    try {
      await changeAdminPassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });

      setValues({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      clearSession('passwordChanged');
      navigate('/admin/login', {
        replace: true,
        state: { noticeType: 'passwordChanged' },
      });
    } catch (error) {
      const httpStatus = error?.status;
      if (httpStatus === 401) {
        setServerError(error?.message || t('adminAuth.errors.invalidCredentials'));
      } else if (httpStatus === 400 || httpStatus === 403) {
        const firstDetail = error?.details?.[0]?.message;
        setServerError(
          firstDetail || error?.message || t('adminAuth.errors.validationSummary')
        );
      } else if (httpStatus === 429) {
        setServerError(t('adminAuth.errors.rateLimited'));
      } else {
        setServerError(t('adminAuth.errors.networkFailure'));
      }
      setIsSubmitting(false);
    }
  };

  const roleDisplay = admin?.role?.displayName
    ? resolveField(admin.role.displayName)
    : { text: admin?.role?.name || '', resolvedLang: language };

  const formattedLastLogin = formatLoginTimestamp(admin?.lastLoginAt, language);

  return (
    <AdminAuthShell
      maxWidth="default"
      headerActions={
        <Button
          variant="ivoryOutline"
          size="sm"
          disabled={isLoggingOut}
          onClick={handleLogout}
          className={cn('rounded-sm', isGujarati && 'font-gujarati-body')}
        >
          {isLoggingOut
            ? t('adminAuth.account.signingOutLabel')
            : t('adminAuth.account.signOutLabel')}
        </Button>
      }
    >
      <div className="space-y-8">
        <div className="border-b border-bronze/25 pb-5">
          <p
            className={cn(
              'text-xs font-medium text-bronze',
              isGujarati ? 'font-gujarati-body' : 'uppercase tracking-[0.2em]'
            )}
          >
            {t('adminAuth.account.eyebrow')}
          </p>
          <h1
            className={cn(
              'mt-2 font-heading text-3xl font-semibold text-burgundy-dark',
              isGujarati && 'font-gujarati-heading'
            )}
          >
            {t('adminAuth.account.title')}
          </h1>
          <p
            className={cn(
              'mt-2 max-w-2xl text-sm leading-relaxed text-charcoal/80',
              isGujarati && 'font-gujarati-body'
            )}
          >
            {t('adminAuth.account.subtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Verified Profile Summary */}
          <Card
            variant="default"
            padding="lg"
            className="space-y-5 rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow lg:col-span-5"
          >
            <div className="flex items-center justify-between gap-3 border-b border-bronze/20 pb-3">
              <h2
                className={cn(
                  'font-heading text-2xl font-semibold text-burgundy-dark',
                  isGujarati && 'font-gujarati-heading'
                )}
              >
                {t('adminAuth.account.profileTitle')}
              </h2>
              {roleDisplay.text && (
                <Badge variant="burgundy" lang={roleDisplay.resolvedLang}>
                  {roleDisplay.text}
                </Badge>
              )}
            </div>

            {isRefreshingProfile && (
              <p
                className={cn(
                  'text-xs text-bronze',
                  isGujarati && 'font-gujarati-body'
                )}
              >
                {t('adminAuth.account.refreshingProfile')}
              </p>
            )}

            {profileWarning && (
              <StatusState
                variant="info"
                message={profileWarning}
                lang={language}
                className="rounded-sm border-bronze/30 p-3.5 text-xs"
              />
            )}

            <dl className="space-y-4 text-sm">
              <div>
                <dt
                  className={cn(
                    'text-xs font-semibold text-burgundy',
                    isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                  )}
                >
                  {t('adminAuth.account.fullNameLabel')}
                </dt>
                <dd className="mt-1 font-medium text-charcoal">
                  {admin?.fullName || '—'}
                </dd>
              </div>

              <div>
                <dt
                  className={cn(
                    'text-xs font-semibold text-burgundy',
                    isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                  )}
                >
                  {t('adminAuth.account.emailLabel')}
                </dt>
                <dd className="mt-1 break-all text-charcoal/90">
                  {admin?.email || '—'}
                </dd>
              </div>

              <div>
                <dt
                  className={cn(
                    'text-xs font-semibold text-burgundy',
                    isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                  )}
                >
                  {t('adminAuth.account.roleLabel')}
                </dt>
                <dd
                  lang={roleDisplay.resolvedLang}
                  className={cn(
                    'mt-1 text-charcoal/90',
                    roleDisplay.resolvedLang === 'gu' && 'font-gujarati-body'
                  )}
                >
                  {roleDisplay.text || '—'}
                </dd>
              </div>

              <div>
                <dt
                  className={cn(
                    'text-xs font-semibold text-burgundy',
                    isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                  )}
                >
                  {t('adminAuth.account.onboardingLabel')}
                </dt>
                <dd className="mt-1">
                  <Badge variant="default" lang={language}>
                    {admin?.onboardingStatus === 'pending'
                      ? t('adminAuth.account.onboardingPending')
                      : t('adminAuth.account.onboardingCompleted')}
                  </Badge>
                </dd>
              </div>

              <div>
                <dt
                  className={cn(
                    'text-xs font-semibold text-burgundy',
                    isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                  )}
                >
                  {t('adminAuth.account.lastLoginLabel')}
                </dt>
                <dd
                  className={cn(
                    'mt-1 text-charcoal/85',
                    isGujarati && 'font-gujarati-body'
                  )}
                >
                  {formattedLastLogin || t('adminAuth.account.lastLoginNever')}
                </dd>
              </div>

              <div>
                <dt
                  className={cn(
                    'text-xs font-semibold text-burgundy',
                    isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                  )}
                >
                  {t('adminAuth.account.permissionsLabel')}
                </dt>
                <dd className="mt-2 flex flex-wrap gap-1.5">
                  {permissions.map((perm) => (
                    <Badge key={perm} variant="outline" className="text-[11px]">
                      {perm}
                    </Badge>
                  ))}
                </dd>
              </div>
            </dl>
          </Card>

          {/* Change Password */}
          <Card
            variant="default"
            padding="lg"
            className="rounded-sm border-bronze/30 border-t-4 border-t-burgundy bg-ivory-surface heritage-card-shadow lg:col-span-7"
          >
            <h2
              className={cn(
                'font-heading text-2xl font-semibold text-burgundy-dark',
                isGujarati && 'font-gujarati-heading'
              )}
            >
              {t('adminAuth.account.changePasswordTitle')}
            </h2>
            <p
              className={cn(
                'mt-1.5 text-sm leading-relaxed text-charcoal/80',
                isGujarati && 'font-gujarati-body'
              )}
            >
              {t('adminAuth.account.changePasswordDescription')}
            </p>

            {serverError && (
              <div className="mt-4">
                <StatusState
                  variant="error"
                  title={t('adminAuth.account.changePasswordTitle')}
                  message={serverError}
                  lang={language}
                  className="rounded-sm border-burgundy/40 bg-ivory"
                />
              </div>
            )}

            <form
              onSubmit={handlePasswordSubmit}
              noValidate
              className="mt-5 space-y-4"
            >
              <PasswordField
                id="account-current-password"
                name="currentPassword"
                label={t('adminAuth.account.currentPasswordLabel')}
                value={values.currentPassword}
                onChange={handleChange}
                placeholder={t('adminAuth.account.currentPasswordPlaceholder')}
                autoComplete="current-password"
                required
                disabled={isSubmitting}
                error={errors.currentPassword}
              />

              <PasswordField
                id="account-new-password"
                name="newPassword"
                label={t('adminAuth.account.newPasswordLabel')}
                value={values.newPassword}
                onChange={handleChange}
                placeholder={t('adminAuth.account.newPasswordPlaceholder')}
                autoComplete="new-password"
                required
                disabled={isSubmitting}
                error={errors.newPassword}
              />

              <PasswordField
                id="account-confirm-password"
                name="confirmPassword"
                label={t('adminAuth.account.confirmPasswordLabel')}
                value={values.confirmPassword}
                onChange={handleChange}
                placeholder={t('adminAuth.account.confirmPasswordPlaceholder')}
                autoComplete="new-password"
                required
                disabled={isSubmitting}
                error={errors.confirmPassword}
              />

              <PasswordRequirementsList password={values.newPassword} />

              <Button
                type="submit"
                variant="burgundy"
                size="md"
                disabled={isSubmitting}
                className={cn('rounded-sm', isGujarati && 'font-gujarati-body')}
              >
                {isSubmitting
                  ? t('adminAuth.account.submittingChangeLabel')
                  : t('adminAuth.account.submitChangeLabel')}
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </AdminAuthShell>
  );
}
