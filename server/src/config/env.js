import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(serverRoot, '.env') });

const POSITIVE_INT_REGEX = /^[1-9]\d*$/;
const MAX_TRUSTED_PROXY_HOPS = 10;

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

    jwtAccessSecret: (rawEnv.JWT_ACCESS_SECRET || '').trim(),
    jwtAccessExpiresIn: (rawEnv.JWT_ACCESS_EXPIRES_IN || '15m').trim(),
    refreshTokenTtlDays: parsePositiveInt(rawEnv.REFRESH_TOKEN_TTL_DAYS, 7),
    passwordResetTtlMinutes: parsePositiveInt(
      rawEnv.PASSWORD_RESET_TTL_MINUTES,
      30
    ),

    cookieSameSite,
    cookieSecure,

    smtp: {
      host: (rawEnv.SMTP_HOST || '').trim(),
      port: parsePositiveInt(rawEnv.SMTP_PORT, 587),
      secure: parseBoolean(rawEnv.SMTP_SECURE, false),
      user: (rawEnv.SMTP_USER || '').trim(),
      pass: rawEnv.SMTP_PASS || '',
      from: (rawEnv.EMAIL_FROM || '').trim(),
    },
    frontendResetUrl: (
      rawEnv.FRONTEND_RESET_URL || 'http://localhost:5173/admin/reset-password'
    ).trim(),
  };
}

export const env = createEnvConfig(process.env);
