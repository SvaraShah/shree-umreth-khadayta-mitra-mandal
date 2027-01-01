import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AdminAuthShell } from '../../components/admin/AdminAuthShell.jsx';
import { PasswordField } from '../../components/admin/PasswordField.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { AUTH_STATUS, useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  DEFAULT_ADMIN_AUTH_REDIRECT,
  sanitizeAdminRedirectPath,
  validateLoginForm,
} from '../../utils/authValidation.js';
import { cn } from '../../utils/cn.js';

function resolveNoticeCopy(noticeType, t) {
  switch (noticeType) {
    case 'loggedOut':
      return {
        variant: 'info',
        message: t('adminAuth.login.loggedOutNotice'),
      };
    case 'logoutNetworkWarning':
      return {
        variant: 'error',
        message: t('adminAuth.login.logoutNetworkWarning'),
      };
    case 'passwordChanged':
      return {
        variant: 'info',
        message: t('adminAuth.login.passwordChangedNotice'),
      };
    case 'sessionExpired':
      return {
        variant: 'info',
        message: t('adminAuth.login.sessionExpiredNotice'),
      };
    default:
      return null;
  }
}

export default function AdminLoginPage() {
  const { language, isGujarati, t } = useLanguage();
  const {
    status,
    sessionNotice,
    login,
    clearSessionNotice,
    ensureSessionInitialized,
  } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);

  const redirectTarget = sanitizeAdminRedirectPath(
    location.state?.from || searchParams.get('redirect'),
    DEFAULT_ADMIN_AUTH_REDIRECT
  );

  const routeNotice = resolveNoticeCopy(
    location.state?.noticeType || sessionNotice,
    t
  );

  useEffect(() => {
    ensureSessionInitialized();
  }, [ensureSessionInitialized]);

  if (status === AUTH_STATUS.AUTHENTICATED) {
    return <Navigate to={redirectTarget} replace />;
  }

  if (status === AUTH_STATUS.INITIALIZING) {
    return (
      <AdminAuthShell>
        <StatusState
          variant="loading"
          title={t('adminAuth.initializingSession')}
          lang={language}
          className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
        />
      </AdminAuthShell>
    );
  }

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
    if (sessionNotice) {
      clearSessionNotice();
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const validationErrors = validateLoginForm(values, t);
    setErrors(validationErrors);
    setServerError(null);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);

    try {
      await login({
        email: values.email,
        password: values.password,
      });
      setValues({ email: '', password: '' });
      navigate(redirectTarget, { replace: true });
    } catch (error) {
      const httpStatus = error?.status;
      if (httpStatus === 429) {
        setServerError(t('adminAuth.errors.rateLimited'));
      } else if (httpStatus === 403) {
        const msg = String(error?.message || '').toLowerCase();
        setServerError(
          msg.includes('pending')
            ? t('adminAuth.errors.onboardingPending')
            : t('adminAuth.errors.accountDeactivated')
        );
      } else if (httpStatus === 401) {
        setServerError(t('adminAuth.errors.invalidCredentials'));
      } else if (httpStatus === 400) {
        setServerError(error?.message || t('adminAuth.errors.validationSummary'));
      } else if (typeof httpStatus === 'number' && httpStatus >= 500) {
        setServerError(error?.message || t('adminAuth.errors.serverError'));
      } else if (typeof httpStatus === 'number') {
        setServerError(error?.message || t('adminAuth.errors.serverError'));
      } else {
        setServerError(t('adminAuth.errors.networkFailure'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputBaseClass = cn(
    'mt-1.5 w-full rounded-sm border border-bronze/35 bg-ivory px-3.5 py-2.5 text-sm text-charcoal placeholder:text-charcoal/50 focus:border-burgundy focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-burgundy disabled:cursor-not-allowed disabled:opacity-60',
    isGujarati && 'font-gujarati-body'
  );

  return (
    <AdminAuthShell>
      <div className="mx-auto max-w-md space-y-6">
        <div className="text-center">
          <p
            className={cn(
              'text-xs font-medium text-bronze',
              isGujarati ? 'font-gujarati-body' : 'uppercase tracking-[0.2em]'
            )}
          >
            {t('adminAuth.login.eyebrow')}
          </p>
          <h1
            className={cn(
              'mt-2 font-heading text-3xl font-semibold text-burgundy-dark',
              isGujarati && 'font-gujarati-heading'
            )}
          >
            {t('adminAuth.login.title')}
          </h1>
          <p
            className={cn(
              'mt-2 text-sm leading-relaxed text-charcoal/80',
              isGujarati && 'font-gujarati-body'
            )}
          >
            {t('adminAuth.login.subtitle')}
          </p>
        </div>

        {routeNotice && !serverError && (
          <StatusState
            variant={routeNotice.variant}
            title={t('adminAuth.sessionNoticeTitle')}
            message={routeNotice.message}
            lang={language}
            className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
          />
        )}

        {serverError && (
          <StatusState
            variant="error"
            title={t('adminAuth.login.title')}
            message={serverError}
            lang={language}
            className="rounded-sm border-burgundy/40 bg-ivory-surface heritage-card-shadow"
          />
        )}

        <Card
          variant="default"
          padding="lg"
          className="rounded-sm border-bronze/30 border-t-4 border-t-burgundy bg-ivory-surface heritage-card-shadow"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="admin-login-email"
                className={cn(
                  'block text-xs font-semibold text-charcoal',
                  isGujarati && 'font-gujarati-body'
                )}
              >
                {t('adminAuth.login.emailLabel')} *
              </label>
              <input
                id="admin-login-email"
                name="email"
                type="email"
                required
                disabled={isSubmitting}
                autoComplete="email"
                value={values.email}
                onChange={handleChange}
                placeholder={t('adminAuth.login.emailPlaceholder')}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'admin-login-email-error' : undefined}
                className={cn(inputBaseClass, errors.email && 'border-burgundy')}
              />
              {errors.email && (
                <p
                  id="admin-login-email-error"
                  className={cn(
                    'mt-1 text-xs font-medium text-burgundy',
                    isGujarati && 'font-gujarati-body'
                  )}
                >
                  {errors.email}
                </p>
              )}
            </div>

            <PasswordField
              id="admin-login-password"
              name="password"
              label={t('adminAuth.login.passwordLabel')}
              value={values.password}
              onChange={handleChange}
              placeholder={t('adminAuth.login.passwordPlaceholder')}
              autoComplete="current-password"
              required
              disabled={isSubmitting}
              error={errors.password}
            />

            <div className="pt-1">
              <Button
                type="submit"
                variant="burgundy"
                size="md"
                fullWidth
                disabled={isSubmitting}
                className={cn('rounded-sm', isGujarati && 'font-gujarati-body')}
              >
                {isSubmitting
                  ? t('adminAuth.login.submittingLabel')
                  : t('adminAuth.login.submitLabel')}
              </Button>
            </div>
          </form>

          <div className="mt-5 border-t border-bronze/20 pt-4">
            <p
              className={cn(
                'text-xs font-semibold text-burgundy-dark',
                isGujarati && 'font-gujarati-body'
              )}
            >
              {t('adminAuth.login.forgotPasswordTitle')}
            </p>
            <p
              className={cn(
                'mt-1 text-xs leading-relaxed text-charcoal/80',
                isGujarati && 'font-gujarati-body'
              )}
            >
              {t('adminAuth.login.forgotPasswordHelp')}
            </p>
          </div>
        </Card>
      </div>
    </AdminAuthShell>
  );
}
