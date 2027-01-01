import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(serverRoot, '.env') });

const POSITIVE_INT_REGEX = /^[1-9]\d*$/;
const MAX_TRUSTED_PROXY_HOPS = 10;
const MIN_JWT_SECRET_LENGTH = 32;
const EMAIL_ADDRESS_HINT_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseClientOrigins(rawOrigins, isProduction = false) {
  if (!rawOrigins || typeof rawOrigins !== 'string' || !rawOrigins.trim()) {
    if (isProduction) {
      throw new Error(
        'CLIENT_URL must be explicitly configured in production.'
      );
    }
    return ['http://localhost:5173'];
  }

  const origins = rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (origins.length === 0) {
    if (isProduction) {
      throw new Error(
        'CLIENT_URL must contain at least one valid origin in production.'
      );
    }
    return ['http://localhost:5173'];
  }

  return origins.map((origin) => {
    let parsed;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error(`Invalid CLIENT_URL origin: "${origin}".`);
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(`Invalid CLIENT_URL protocol for "${origin}".`);
    }
    return parsed.origin;
  });
}

export function parseTrustProxy(rawValue, isProduction = false) {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    if (isProduction) {
      throw new Error(
        'TRUST_PROXY must be explicitly configured in production ("false" or a positive integer hop count).'
      );
    }
    return false;
  }

  if (typeof rawValue === 'boolean') {
    if (rawValue === true) {
      throw new Error(
        'TRUST_PROXY=true is disallowed because it trusts unverified forwarded IP headers.'
      );
    }
    return false;
  }

  const normalized = String(rawValue).trim().toLowerCase();

  if (normalized === 'true') {
    throw new Error(
      'TRUST_PROXY=true is disallowed because it trusts unverified forwarded IP headers.'
    );
  }

  if (normalized === 'false' || normalized === '0') {
    return false;
  }

  if (!POSITIVE_INT_REGEX.test(normalized)) {
    throw new Error(
      `Invalid TRUST_PROXY value "${rawValue}". Expected "false" or a positive integer hop count.`
    );
  }

  const hops = Number.parseInt(normalized, 10);
  if (hops > MAX_TRUSTED_PROXY_HOPS) {
    throw new Error(
      `Invalid TRUST_PROXY hop count ${hops}. Must not exceed ${MAX_TRUSTED_PROXY_HOPS}.`
    );
  }

  return hops;
}

function validateJwtAccessSecret(rawSecret, isProduction) {
  const secret = typeof rawSecret === 'string' ? rawSecret.trim() : '';
  if (isProduction && secret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_ACCESS_SECRET must be configured with at least ${MIN_JWT_SECRET_LENGTH} characters in production.`
    );
  }
  return secret;
}

function validateFrontendResetUrl(rawUrl, isProduction) {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) {
    if (isProduction) {
      throw new Error(
        'FRONTEND_RESET_URL must be explicitly configured in production.'
      );
    }
    return 'http://localhost:5173/admin/reset-password';
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('FRONTEND_RESET_URL must be a valid http(s) URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('FRONTEND_RESET_URL must use http or https protocol.');
  }

  return trimmed;
}

function parseSmtpConfig(rawEnv, isProduction) {
  const host = (rawEnv.SMTP_HOST || '').trim();
  const user = (rawEnv.SMTP_USER || '').trim();
  const pass = rawEnv.SMTP_PASS || '';
  const from = (rawEnv.EMAIL_FROM || '').trim();
  const secure = parseBoolean(rawEnv.SMTP_SECURE, false);

  let port = 587;
  if (rawEnv.SMTP_PORT !== undefined && String(rawEnv.SMTP_PORT).trim() !== '') {
    const rawPort = String(rawEnv.SMTP_PORT).trim();
    if (!POSITIVE_INT_REGEX.test(rawPort)) {
      throw new Error('SMTP_PORT must be a valid TCP port between 1 and 65535.');
    }
    port = Number.parseInt(rawPort, 10);
    if (port < 1 || port > 65535) {
      throw new Error('SMTP_PORT must be between 1 and 65535.');
    }
  }

  if (isProduction) {
    if (!host) {
      throw new Error('SMTP_HOST must be configured in production.');
    }
    if (!from || (!EMAIL_ADDRESS_HINT_REGEX.test(from) && !/<[^>]+@[^>]+>/.test(from))) {
      throw new Error('EMAIL_FROM must be a valid sender email address in production.');
    }
  }

  if ((user && !pass) || (!user && pass)) {
    throw new Error(
      'SMTP_USER and SMTP_PASS must both be provided together when SMTP authentication is used.'
    );
  }

  return {
    host,
    port,
    secure,
    user,
    pass,
    from,
  };
}

function parseCloudinaryConfig(rawEnv) {
  const cloudName = (rawEnv.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (rawEnv.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (rawEnv.CLOUDINARY_API_SECRET || '').trim();

  const providedCount = [cloudName, apiKey, apiSecret].filter(Boolean).length;
  if (providedCount > 0 && providedCount < 3) {
    throw new Error(
      'CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET must all be provided together.'
    );
  }

  return {
    cloudName,
    apiKey,
    apiSecret,
  };
}

const parsePositiveInt = (rawValue, fallback) => {
  const parsed = Number.parseInt(String(rawValue ?? ''), 10);
  return Number.isNaN(parsed) || parsed <= 0 ? fallback : parsed;
};

const parseBoolean = (rawValue, fallback) => {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return fallback;
  }
  const normalized = String(rawValue).trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') return true;
  if (normalized === 'false' || normalized === '0') return false;
  return fallback;
};

const parseSameSite = (rawValue, isProduction) => {
  const normalized = String(rawValue || '').trim().toLowerCase();
  if (normalized === 'strict' || normalized === 'lax' || normalized === 'none') {
    return normalized;
  }
  return isProduction ? 'none' : 'lax';
};

export function createEnvConfig(rawEnv = process.env) {
  const nodeEnv = rawEnv.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';

  const cookieSameSite = parseSameSite(rawEnv.COOKIE_SAME_SITE, isProduction);
  const cookieSecure =
    cookieSameSite === 'none'
      ? true
      : parseBoolean(rawEnv.COOKIE_SECURE, isProduction);

  return {
    port: parsePositiveInt(rawEnv.PORT, 5000),
    nodeEnv,
    isProduction,
    isTest: nodeEnv === 'test',
    trustProxy: parseTrustProxy(rawEnv.TRUST_PROXY, isProduction),
    mongodbUri: (rawEnv.MONGODB_URI || '').trim(),
    clientOrigins: parseClientOrigins(rawEnv.CLIENT_URL, isProduction),

    jwtAccessSecret: validateJwtAccessSecret(
      rawEnv.JWT_ACCESS_SECRET,
      isProduction
    ),
    jwtAccessExpiresIn: (rawEnv.JWT_ACCESS_EXPIRES_IN || '15m').trim(),
    refreshTokenTtlDays: parsePositiveInt(rawEnv.REFRESH_TOKEN_TTL_DAYS, 7),
    passwordResetTtlMinutes: parsePositiveInt(
      rawEnv.PASSWORD_RESET_TTL_MINUTES,
      30
    ),

    cookieSameSite,
    cookieSecure,

    smtp: parseSmtpConfig(rawEnv, isProduction),
    cloudinary: parseCloudinaryConfig(rawEnv),
    frontendResetUrl: validateFrontendResetUrl(
      rawEnv.FRONTEND_RESET_URL,
      isProduction
    ),
  };
}

export const env = createEnvConfig(process.env);
