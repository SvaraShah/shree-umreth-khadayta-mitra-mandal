import { useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePublicSite } from '../../context/PublicSiteContext.jsx';

function upsertMetaTag(attrName, attrValue, content) {
  if (typeof document === 'undefined') return;
  const selector = `meta[${attrName}="${attrValue}"]`;
  let element = document.head.querySelector(selector);
  if (!content) {
    if (element && element.dataset.managedSeo === 'true') {
      element.remove();
    }
    return;
  }
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attrName, attrValue);
    element.dataset.managedSeo = 'true';
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

/**
 * Synchronizes document title and standard/OpenGraph meta tags from
 * bilingual CMS site SEO settings with optional per-route overrides.
 */
export function SeoHead({
  title,
  description,
  keywords,
  ogImageUrl,
  ogType = 'website',
} = {}) {
  const { language, t, resolveField } = useLanguage();
  const { settings } = usePublicSite();

  const defaultSiteName =
    resolveField(settings.mandalName, '').text || t('brand.name');
  const defaultSeoTitle =
    resolveField(settings.seo?.defaultMetaTitle, '').text || defaultSiteName;
  const defaultSeoDesc =
    resolveField(settings.seo?.defaultMetaDescription, '').text ||
    resolveField(settings.homepage?.heroSubtitle, '').text ||
    t('home.hero.subtitle');
  const defaultSeoKeywords = resolveField(settings.seo?.keywords, '').text || '';
  const defaultOgImage =
    settings.seo?.ogImage?.url || settings.heroBanner?.url || '';

  const resolvedTitle = title
    ? `${title} | ${defaultSiteName}`
    : defaultSeoTitle;
  const resolvedDescription = description || defaultSeoDesc;
  const resolvedKeywords =
    keywords !== undefined ? keywords : defaultSeoKeywords;
  const resolvedOgImage = ogImageUrl || defaultOgImage;
  const resolvedLocale = language === 'gu' ? 'gu_IN' : 'en_IN';

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = language === 'gu' ? 'gu' : 'en';
    document.title = resolvedTitle;
    upsertMetaTag('name', 'description', resolvedDescription);
    upsertMetaTag('name', 'keywords', resolvedKeywords);
    upsertMetaTag('property', 'og:type', ogType);
    upsertMetaTag('property', 'og:locale', resolvedLocale);
    upsertMetaTag('property', 'og:site_name', defaultSiteName);
    upsertMetaTag('property', 'og:title', resolvedTitle);
    upsertMetaTag('property', 'og:description', resolvedDescription);
    upsertMetaTag('property', 'og:image', resolvedOgImage);
  }, [
    defaultSiteName,
    language,
    ogType,
    resolvedDescription,
    resolvedKeywords,
    resolvedLocale,
    resolvedOgImage,
    resolvedTitle,
  ]);

  return null;
}
