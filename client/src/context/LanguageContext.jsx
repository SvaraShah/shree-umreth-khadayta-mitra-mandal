import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { en } from '../translations/en.js';
import { gu } from '../translations/gu.js';
import {
  buildLocalizedPath,
  DEFAULT_LANGUAGE,
  getLanguageFromPath,
  getLocalizedField,
  getStoredLanguage,
  isSupportedLanguage,
  localizeRoute,
  MANDAL_PLACEHOLDER,
  persistLanguage,
} from '../utils/localization.js';

const DICTIONARIES = { en, gu };

const LanguageContext = createContext(null);

function isAdminPathname(pathname = '') {
  return /^\/admin(?=\/|$)/.test(pathname.trim());
}

function resolveNestedKey(dictionary, key) {
  return key.split('.').reduce((acc, part) => {
    if (acc && typeof acc === 'object' && part in acc) {
      return acc[part];
    }
    return undefined;
  }, dictionary);
}

/**
 * Provides route-synchronized English/Gujarati language state, localStorage persistence,
 * URL-preserving language switching inside /admin/*, dictionary lookup with fallback,
 * and bilingual data field resolution.
 */
export function LanguageProvider({ children }) {
  const location = useLocation();
  const navigate = useNavigate();

  const [preferredLang, setPreferredLang] = useState(
    () => getStoredLanguage() || DEFAULT_LANGUAGE
  );

  const routeLang = getLanguageFromPath(location.pathname);
  const language = routeLang || preferredLang || DEFAULT_LANGUAGE;

  useEffect(() => {
    persistLanguage(language);
    document.documentElement.lang = language;
    document.documentElement.dataset.lang = language;
  }, [language]);

  const switchLanguage = useCallback(
    (nextLang) => {
      if (!isSupportedLanguage(nextLang)) return;
      persistLanguage(nextLang);
      setPreferredLang(nextLang);

      if (isAdminPathname(location.pathname)) {
        return;
      }

      const nextPath = buildLocalizedPath(nextLang, location.pathname);
      navigate(`${nextPath}${location.search}${location.hash}`);
    },
    [location.hash, location.pathname, location.search, navigate]
  );

  const t = useCallback(
    (key) => {
      const currentDict = DICTIONARIES[language] || DICTIONARIES[DEFAULT_LANGUAGE];
      const value = resolveNestedKey(currentDict, key);
      if (value !== undefined && value !== '') {
        return value;
      }

      const fallbackDict = DICTIONARIES[DEFAULT_LANGUAGE];
      const fallbackValue = resolveNestedKey(fallbackDict, key);
      if (fallbackValue !== undefined && fallbackValue !== '') {
        return fallbackValue;
      }

      return `[MISSING: ${key}]`;
    },
    [language]
  );

  const resolveField = useCallback(
    (field, placeholder = MANDAL_PLACEHOLDER) =>
      getLocalizedField(field, language, placeholder),
    [language]
  );

  const toLocalizedPath = useCallback(
    (subpath = '') => localizeRoute(language, subpath),
    [language]
  );

  const value = useMemo(
    () => ({
      language,
      isGujarati: language === 'gu',
      switchLanguage,
      t,
      resolveField,
      toLocalizedPath,
    }),
    [language, resolveField, switchLanguage, t, toLocalizedPath]
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
