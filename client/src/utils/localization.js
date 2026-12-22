export const SUPPORTED_LANGUAGES = ['en', 'gu'];
export const DEFAULT_LANGUAGE = 'en';
export const LANGUAGE_STORAGE_KEY = 'mandal_language';
export const MANDAL_PLACEHOLDER = '[CONTENT REQUIRED FROM MANDAL]';

export function isSupportedLanguage(lang) {
  return SUPPORTED_LANGUAGES.includes(lang);
}

export function getLanguageFromPath(pathname = '/') {
  const normalized = pathname.trim();
  const match = normalized.match(/^\/(en|gu)(?=\/|$)/);
  return match ? match[1] : null;
}

export function getStoredLanguage() {
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isSupportedLanguage(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function persistLanguage(lang) {
  if (!isSupportedLanguage(lang)) return;
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors in restricted browser environments.
  }
}

/**
 * Replaces or prepends the language segment while preserving the active subpath.
 * Example: /en/about -> /gu/about
 */
export function buildLocalizedPath(targetLang, currentPath = '/') {
  const safeLang = isSupportedLanguage(targetLang) ? targetLang : DEFAULT_LANGUAGE;
  const cleanPath = currentPath.startsWith('/') ? currentPath : `/${currentPath}`;
  const existingLang = getLanguageFromPath(cleanPath);

  if (existingLang) {
    const remainder = cleanPath.slice(`/${existingLang}`.length);
    return `/${safeLang}${remainder}`;
  }

  if (cleanPath === '/' || cleanPath === '/system-status') {
    return `/${safeLang}`;
  }

  return `/${safeLang}${cleanPath}`;
}

/**
 * Prefix a relative public route (e.g. '/about' or '') with the active language code.
 */
export function localizeRoute(lang, subpath = '') {
  const safeLang = isSupportedLanguage(lang) ? lang : DEFAULT_LANGUAGE;
  if (!subpath || subpath === '/') {
    return `/${safeLang}`;
  }
  const normalizedSubpath = subpath.startsWith('/') ? subpath : `/${subpath}`;
  return `/${safeLang}${normalizedSubpath}`;
}

/**
 * Resolves a bilingual object ({ en, gu }) or plain string with explicit fallback.
 * Never returns an empty string silently when fallback content is available.
 */
export function getLocalizedField(value, language = DEFAULT_LANGUAGE, placeholder = MANDAL_PLACEHOLDER) {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed) {
      return { text: trimmed, isFallback: false, resolvedLang: language };
    }
    return { text: placeholder, isFallback: true, resolvedLang: language };
  }

  if (value && typeof value === 'object') {
    const primary = typeof value[language] === 'string' ? value[language].trim() : '';
    if (primary) {
      return { text: primary, isFallback: false, resolvedLang: language };
    }

    const alternateLang = language === 'gu' ? 'en' : 'gu';
    const alternate =
      typeof value[alternateLang] === 'string' ? value[alternateLang].trim() : '';
    if (alternate) {
      return { text: alternate, isFallback: true, resolvedLang: alternateLang };
    }
  }

  return { text: placeholder, isFallback: true, resolvedLang: language };
}
