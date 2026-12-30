import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AdminAuthShell } from '../../components/admin/AdminAuthShell.jsx';
import { PasswordField } from '../../components/admin/PasswordField.jsx';
import { PasswordRequirementsList } from '../../components/admin/PasswordRequirementsList.jsx';
import { Button, ButtonLink } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  resetAdminPassword,
  setupAdminPassword,
} from '../../services/authService.js';
import {
  isValidResetTokenFormat,
  validateResetOrSetupForm,
} from '../../utils/authValidation.js';
import { cn } from '../../utils/cn.js';

function parseResetLinkParams(search = '') {
  const params = new URLSearchParams(search);
  return {
    hasTokenParam: params.has('token'),
    token: (params.get('token') || '').trim(),
    isSetupMode: params.get('mode') === 'setup',
  };
}

export default function AdminResetPasswordPage() {
  const { language, isGujarati, t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  const [linkState, setLinkState] = useState(() => {
    const initial = parseResetLinkParams(location.search);
    return {
      token: initial.hasTokenParam ? initial.token : '',
      isSetupMode: initial.isSetupMode,
    };
  });

  const lastCapturedRef = useRef(linkState);

  const [values, setValues] = useState({
    newPassword: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState('idle');
  const [serverError, setServerError] = useState(null);

  useEffect(() => {
    const incoming = parseResetLinkParams(location.search);
    if (!incoming.hasTokenParam) {
      return;
    }

    const nextLink = {
      token: incoming.token,
      isSetupMode: incoming.isSetupMode,
    };

    const changed =
      lastCapturedRef.current.token !== nextLink.token ||
      lastCapturedRef.current.isSetupMode !== nextLink.isSetupMode;

    if (changed) {
      lastCapturedRef.current = nextLink;
      setLinkState(nextLink);
      setValues({ newPassword: '', confirmPassword: '' });
      setErrors({});
      setSubmitState('idle');
      setServerError(null);
    }

    const cleanSearch = incoming.isSetupMode ? '?mode=setup' : '';
    navigate(`${location.pathname}${cleanSearch}`, { replace: true });
  }, [location.pathname, location.search, navigate]);

  const hasValidToken = isValidResetTokenFormat(linkState.token);
  const isSetup = linkState.isSetupMode;

  const eyebrowText = isSetup
    ? t('adminAuth.reset.setupEyebrow')
    : t('adminAuth.reset.resetEyebrow');
  const titleText = isSetup
    ? t('adminAuth.reset.setupTitle')
    : t('adminAuth.reset.resetTitle');
  const subtitleText = isSetup
    ? t('adminAuth.reset.setupSubtitle')
    : t('adminAuth.reset.resetSubtitle');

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

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || !hasValidToken) return;

    const validationErrors = validateResetOrSetupForm(
      values,
      linkState.token,
      t
    );
    setErrors(validationErrors);
    setServerError(null);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);

    try {
      const action = isSetup ? setupAdminPassword : resetAdminPassword;
      await action({
        token: linkState.token,
        newPassword: values.newPassword,
      });

      setValues({ newPassword: '', confirmPassword: '' });
      setSubmitState('success');
    } catch (error) {
      const httpStatus = error?.status;
      if (httpStatus === 429) {
        setServerError(t('adminAuth.errors.rateLimited'));
      } else if (httpStatus === 400 || httpStatus === 403) {
        const firstDetail = error?.details?.[0]?.message;
        setServerError(firstDetail || error?.message || t('adminAuth.errors.invalidOrMissingToken'));
      } else {
        setServerError(t('adminAuth.errors.networkFailure'));
      }
      setSubmitState('error');
    } finally {
      setIsSubmitting(false);
    }
  };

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
            {eyebrowText}
          </p>
          <h1
            className={cn(
              'mt-2 font-heading text-3xl font-semibold text-burgundy-dark',
              isGujarati && 'font-gujarati-heading'
            )}
          >
            {titleText}
          </h1>
          <p
            className={cn(
              'mt-2 text-sm leading-relaxed text-charcoal/80',
              isGujarati && 'font-gujarati-body'
            )}
          >
            {subtitleText}
          </p>
        </div>

        {!hasValidToken ? (
          <Card
            variant="default"
            padding="lg"
            className="space-y-5 rounded-sm border-bronze/30 border-t-4 border-t-burgundy bg-ivory-surface heritage-card-shadow"
          >
            <StatusState
              variant="error"
              title={t('adminAuth.reset.missingTokenTitle')}
              message={t('adminAuth.reset.missingTokenMessage')}
              lang={language}
              className="rounded-sm border-burgundy/35 bg-ivory"
            />
            <ButtonLink
              to="/admin/login"
              variant="burgundy"
              size="md"
              fullWidth
              className={cn('rounded-sm', isGujarati && 'font-gujarati-body')}
            >
              {t('adminAuth.reset.goToLogin')}
            </ButtonLink>
          </Card>
        ) : submitState === 'success' ? (
          <Card
            variant="default"
            padding="lg"
            className="space-y-5 rounded-sm border-bronze/30 border-t-4 border-t-burgundy bg-ivory-surface heritage-card-shadow"
          >
            <StatusState
              variant="info"
              title={
                isSetup
                  ? t('adminAuth.reset.setupSuccessTitle')
                  : t('adminAuth.reset.resetSuccessTitle')
              }
              message={
                isSetup
                  ? t('adminAuth.reset.setupSuccessMessage')
                  : t('adminAuth.reset.resetSuccessMessage')
              }
              lang={language}
              className="rounded-sm border-bronze/35 bg-sandstone/30"
            />
            <ButtonLink
              to="/admin/login"
              variant="burgundy"
              size="md"
              fullWidth
              className={cn('rounded-sm', isGujarati && 'font-gujarati-body')}
            >
              {t('adminAuth.reset.goToLogin')}
            </ButtonLink>
          </Card>
        ) : (
          <>
            {serverError && (
              <StatusState
                variant="error"
                title={titleText}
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
                <PasswordField
                  id="reset-new-password"
                  name="newPassword"
                  label={t('adminAuth.reset.newPasswordLabel')}
                  value={values.newPassword}
                  onChange={handleChange}
                  placeholder={t('adminAuth.reset.newPasswordPlaceholder')}
                  autoComplete="new-password"
                  required
                  disabled={isSubmitting}
                  error={errors.newPassword}
                />

                <PasswordField
                  id="reset-confirm-password"
                  name="confirmPassword"
                  label={t('adminAuth.reset.confirmPasswordLabel')}
                  value={values.confirmPassword}
                  onChange={handleChange}
                  placeholder={t('adminAuth.reset.confirmPasswordPlaceholder')}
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
                  fullWidth
                  disabled={isSubmitting}
                  className={cn('rounded-sm', isGujarati && 'font-gujarati-body')}
                >
                  {isSubmitting
                    ? isSetup
                      ? t('adminAuth.reset.submittingSetupLabel')
                      : t('adminAuth.reset.submittingResetLabel')
                    : isSetup
                      ? t('adminAuth.reset.submitSetupLabel')
                      : t('adminAuth.reset.submitResetLabel')}
                </Button>
              </form>
            </Card>
          </>
        )}
      </div>
    </AdminAuthShell>
  );
}
