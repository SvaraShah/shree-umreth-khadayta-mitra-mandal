import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(serverRoot, '.env') });

const parseClientOrigins = (rawOrigins) => {
  if (!rawOrigins || typeof rawOrigins !== 'string') {
    return ['http://localhost:5173'];
  }

  const origins = rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return origins.length > 0 ? origins : ['http://localhost:5173'];
};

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

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

const parseTrustProxy = (rawValue, prodDefault) => {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return prodDefault ? 1 : false;
  }
  const normalized = String(rawValue).trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false' || normalized === '0') return false;
  const num = Number.parseInt(normalized, 10);
  return Number.isNaN(num) ? normalized : num;
};

const cookieSameSite = parseSameSite(process.env.COOKIE_SAME_SITE, isProduction);
const cookieSecure =
  cookieSameSite === 'none'
    ? true
    : parseBoolean(process.env.COOKIE_SECURE, isProduction);

export const env = {
  port: parsePositiveInt(process.env.PORT, 5000),
  nodeEnv,
  isProduction,
  isTest: nodeEnv === 'test',
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY, isProduction),
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  clientOrigins: parseClientOrigins(process.env.CLIENT_URL),

  jwtAccessSecret: (process.env.JWT_ACCESS_SECRET || '').trim(),
  jwtAccessExpiresIn: (process.env.JWT_ACCESS_EXPIRES_IN || '15m').trim(),
  refreshTokenTtlDays: parsePositiveInt(process.env.REFRESH_TOKEN_TTL_DAYS, 7),
  passwordResetTtlMinutes: parsePositiveInt(
    process.env.PASSWORD_RESET_TTL_MINUTES,
    30
  ),

  cookieSameSite,
  cookieSecure,

  smtp: {
    host: (process.env.SMTP_HOST || '').trim(),
    port: parsePositiveInt(process.env.SMTP_PORT, 587),
    secure: parseBoolean(process.env.SMTP_SECURE, false),
    user: (process.env.SMTP_USER || '').trim(),
    pass: process.env.SMTP_PASS || '',
    from: (process.env.EMAIL_FROM || '').trim(),
  },
  frontendResetUrl: (
    process.env.FRONTEND_RESET_URL || 'http://localhost:5173/admin/reset-password'
  ).trim(),
};
