const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;
export const RESET_TOKEN_MIN_LENGTH = 32;
export const RESET_TOKEN_MAX_LENGTH = 512;
export const PASSWORD_POLICY_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,128}$/;

export const DEFAULT_ADMIN_AUTH_REDIRECT = '/admin/dashboard';

export function validateEmailField(email, t) {
  const trimmed = String(email || '').trim().toLowerCase();
  if (!trimmed) {
    return t('adminAuth.errors.emailRequired');
  }
  if (trimmed.length > 254 || !EMAIL_REGEX.test(trimmed)) {
    return t('adminAuth.errors.emailInvalid');
  }
  return null;
}

export function validateNewPassword(password, t) {
  const value = String(password || '');
  if (!value) {
    return t('adminAuth.errors.passwordRequired');
  }
  if (value.length < PASSWORD_MIN_LENGTH) {
    return t('adminAuth.errors.passwordMinLength');
  }
  if (value.length > PASSWORD_MAX_LENGTH) {
    return t('adminAuth.errors.passwordMaxLength');
  }
  if (!PASSWORD_POLICY_REGEX.test(value)) {
    return t('adminAuth.errors.passwordComplexity');
  }
  return null;
}

export function getPasswordRequirementChecks(password = '') {
  const value = String(password || '');
  return {
    length:
      value.length >= PASSWORD_MIN_LENGTH && value.length <= PASSWORD_MAX_LENGTH,
    uppercase: /[A-Z]/.test(value),
    lowercase: /[a-z]/.test(value),
    number: /\d/.test(value),
    special: /[^A-Za-z0-9]/.test(value),
  };
}

export function validateLoginForm(values, t) {
  const errors = {};
  const emailError = validateEmailField(values.email, t);
  if (emailError) {
    errors.email = emailError;
  }

  const password = String(values.password || '');
  if (!password) {
    errors.password = t('adminAuth.errors.passwordRequired');
  } else if (password.length > PASSWORD_MAX_LENGTH) {
    errors.password = t('adminAuth.errors.passwordMaxLength');
  }

  return errors;
}

export function isValidResetTokenFormat(token) {
  const trimmed = String(token || '').trim();
  return (
    trimmed.length >= RESET_TOKEN_MIN_LENGTH &&
    trimmed.length <= RESET_TOKEN_MAX_LENGTH &&
    !/\s/.test(trimmed)
  );
}

export function validateResetOrSetupForm(values, token, t) {
  const errors = {};

  if (!isValidResetTokenFormat(token)) {
    errors.token = t('adminAuth.errors.invalidOrMissingToken');
  }

  const newPasswordError = validateNewPassword(values.newPassword, t);
  if (newPasswordError) {
    errors.newPassword = newPasswordError;
  }

  const confirmPassword = String(values.confirmPassword || '');
  if (!confirmPassword) {
    errors.confirmPassword = t('adminAuth.errors.confirmPasswordRequired');
  } else if (confirmPassword !== String(values.newPassword || '')) {
    errors.confirmPassword = t('adminAuth.errors.passwordMismatch');
  }

  return errors;
}

export function validateChangePasswordForm(values, t) {
  const errors = {};
  const currentPassword = String(values.currentPassword || '');
  const newPassword = String(values.newPassword || '');
  const confirmPassword = String(values.confirmPassword || '');

  if (!currentPassword) {
    errors.currentPassword = t('adminAuth.errors.currentPasswordRequired');
  } else if (currentPassword.length > PASSWORD_MAX_LENGTH) {
    errors.currentPassword = t('adminAuth.errors.passwordMaxLength');
  }

  const newPasswordError = validateNewPassword(newPassword, t);
  if (newPasswordError) {
    errors.newPassword = newPasswordError;
  } else if (currentPassword && currentPassword === newPassword) {
    errors.newPassword = t('adminAuth.errors.samePassword');
  }

  if (!confirmPassword) {
    errors.confirmPassword = t('adminAuth.errors.confirmPasswordRequired');
  } else if (confirmPassword !== newPassword) {
    errors.confirmPassword = t('adminAuth.errors.passwordMismatch');
  }

  return errors;
}

/**
 * Restricts post-login navigation strictly to safe internal /admin/* paths.
 */
export function sanitizeAdminRedirectPath(
  candidate,
  fallback = DEFAULT_ADMIN_AUTH_REDIRECT
) {
  if (!candidate) return fallback;

  let rawPath = '';
  if (typeof candidate === 'string') {
    rawPath = candidate.trim();
  } else if (typeof candidate === 'object' && typeof candidate.pathname === 'string') {
    rawPath = `${candidate.pathname}${candidate.search || ''}${candidate.hash || ''}`.trim();
  }

  if (!rawPath || rawPath.startsWith('//') || rawPath.includes('\\')) {
    return fallback;
  }

  for (let i = 0; i < rawPath.length; i += 1) {
    const code = rawPath.charCodeAt(i);
    if (code <= 31 || code === 127) {
      return fallback;
    }
  }

  if (!rawPath.startsWith('/') || /^\/[a-zA-Z][a-zA-Z\d+.-]*:/.test(rawPath)) {
    return fallback;
  }

  let parsed;
  try {
    parsed = new URL(rawPath, 'https://mandal.internal');
  } catch {
    return fallback;
  }

  if (parsed.origin !== 'https://mandal.internal') {
    return fallback;
  }

  const normalizedPath = `${parsed.pathname}${parsed.search}${parsed.hash}`;
  if (!/^\/admin(?:\/|$)/.test(parsed.pathname)) {
    return fallback;
  }

  if (/^\/admin\/(?:login|reset-password)(?:\/|$)/.test(parsed.pathname)) {
    return fallback;
  }

  return normalizedPath;
}
