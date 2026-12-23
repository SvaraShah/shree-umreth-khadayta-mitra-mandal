const SENSITIVE_KEY_PATTERN =
  /(pass(wd|word)?|token|secret|authorization|auth[-_]?header|cookie|hash|smtp|api[-_]?key|private[-_]?key|credential|jwt|csrf|session[-_]?(id|key|token)|otp|signature|reset[-_]?(url|link))/i;
const EXACT_SENSITIVE_KEYS = new Set(['pwd', 'salt', 'session', 'auth']);
const SUFFIX_SENSITIVE_PATTERN = /(?:^|[_-])(pwd|salt|otp)$|(?:Pwd|Salt|Otp)$/;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const EMBEDDED_JWT_PATTERN =
  /\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\b/g;
const SENSITIVE_QUERY_PARAM_PATTERN =
  /([?&](?:access_?token|refresh_?token|reset_?token|id_?token|token|secret|password|passwd|pwd|auth|api_?key|key|otp|signature|csrf)=)[^&\s#]+/gi;

function isSensitiveKey(key) {
  const normalized = String(key);
  return (
    EXACT_SENSITIVE_KEYS.has(normalized.toLowerCase()) ||
    SENSITIVE_KEY_PATTERN.test(normalized) ||
    SUFFIX_SENSITIVE_PATTERN.test(normalized)
  );
}

function sanitizeString(value) {
  const redacted = value
    .replace(BEARER_PATTERN, 'Bearer [REDACTED]')
    .replace(EMBEDDED_JWT_PATTERN, '[REDACTED]')
    .replace(SENSITIVE_QUERY_PARAM_PATTERN, '$1[REDACTED]');

  return redacted.length > 500 ? `${redacted.slice(0, 500)}...` : redacted;
}

function sanitizeValue(value, depth = 0) {
  if (depth > 5) {
    return '[TRUNCATED]';
  }

  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === 'string') {
    return sanitizeString(value);
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => sanitizeValue(item, depth + 1));
  }

  if (typeof value === 'object') {
    const clean = {};
    for (const [key, entry] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      if (isSensitiveKey(key)) {
        clean[key] = '[REDACTED]';
      } else {
        clean[key] = sanitizeValue(entry, depth + 1);
      }
    }
    return clean;
  }

  return String(value);
}

export function sanitizeMetadata(metadata) {
  if (!metadata || typeof metadata !== 'object') {
    return {};
  }
  return sanitizeValue(metadata, 0);
}
