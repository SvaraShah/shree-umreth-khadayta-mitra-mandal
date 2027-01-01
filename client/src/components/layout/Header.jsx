import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePublicSite } from '../../context/PublicSiteContext.jsx';
import { PUBLIC_NAV_ITEMS } from '../../data/navigation.js';
import { cn } from '../../utils/cn.js';
import { LanguageSwitcher } from '../common/LanguageSwitcher.jsx';
import { OfficialLogoSlot } from '../common/OfficialLogoSlot.jsx';
import { Container } from '../ui/Container.jsx';

import { DEFAULT_MANDAL_NAME } from '../../utils/publicSiteNormalizers.js';

/**
 * Sticky heritage ivory navigation header with official logo lockup,
 * deep burgundy active indicators, EN/Gujarati pill switcher, and responsive drawer.
 */
export function Header() {
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const { settings } = usePublicSite();
  const logoAlt = resolveField(settings.officialLogo?.alt, '').text || t('brand.name');
  const resolvedMandalName = resolveField(settings.mandalName, '').text;
  const defaultLocalizedMandalName =
    language === 'gu' ? DEFAULT_MANDAL_NAME.gu : DEFAULT_MANDAL_NAME.en;
  const usesCustomMandalName =
    Boolean(resolvedMandalName) &&
    resolvedMandalName !== defaultLocalizedMandalName;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  return (
    <header
      className={cn(
        'sticky top-0 z-40 border-b bg-ivory-surface transition-shadow duration-200',
        isScrolled
          ? 'border-bronze/35 heritage-header-shadow'
          : 'border-bronze/20'
      )}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-sm focus:border focus:border-bronze focus:bg-burgundy-dark focus:px-4 focus:py-2 focus:text-sm focus:text-ivory"
      >
        {t('nav.skipToContent')}
      </a>

      <Container>
        <div className="flex min-h-18 items-center justify-between gap-3 py-2.5 lg:gap-6">
          <Link
            to={toLocalizedPath('')}
            onClick={() => setMobileMenuOpen(false)}
            className="flex min-w-0 items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
          >
            <OfficialLogoSlot
              logoSrc={settings.officialLogo?.url}
              alt={logoAlt}
              size="md"
            />
            <div className="min-w-0">
              {usesCustomMandalName ? (
                <p
                  className={cn(
                    'truncate font-heading text-base font-semibold leading-snug text-burgundy-dark sm:text-[17px]',
                    isGujarati && 'font-gujarati-heading leading-snug'
                  )}
                >
                  {resolvedMandalName}
                </p>
              ) : (
                <>
                  <p
                    className={cn(
                      'truncate font-heading text-base font-semibold leading-tight text-burgundy-dark sm:text-[17px]',
                      isGujarati && 'font-gujarati-heading leading-snug'
                    )}
                  >
                    {t('brand.headerTop')}
                  </p>
                  <p
                    className={cn(
                      'truncate font-heading text-sm font-semibold leading-tight text-burgundy-dark sm:text-[16px]',
                      isGujarati && 'font-gujarati-heading leading-snug'
                    )}
                  >
                    {t('brand.headerBottom')}
                  </p>
                </>
              )}
            </div>
          </Link>

          <nav
            aria-label={t('nav.primaryNavLabel')}
            className="hidden items-center gap-5 lg:flex xl:gap-6"
          >
            {PUBLIC_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.key}
                to={toLocalizedPath(item.path)}
                end={Boolean(item.end)}
                className={({ isActive }) =>
                  cn(
                    'whitespace-nowrap border-b-2 py-1.5 text-sm transition-colors',
                    'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-burgundy',
                    isGujarati ? 'font-gujarati-body' : 'font-medium',
                    isActive
                      ? 'border-burgundy font-semibold text-burgundy'
                      : 'border-transparent text-charcoal/85 hover:border-burgundy/40 hover:text-burgundy'
                  )
                }
              >
                {t(`nav.${item.key}`)}
              </NavLink>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2.5">
            <div className="hidden sm:block">
              <LanguageSwitcher />
            </div>

            <button
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
              aria-label={mobileMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-bronze/40 bg-ivory text-burgundy-dark transition-colors hover:border-burgundy hover:bg-sandstone/40 lg:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
            >
              <span className="sr-only">
                {mobileMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              </span>
              {mobileMenuOpen ? (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                >
                  <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                </svg>
              ) : (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                >
                  <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </Container>

      {mobileMenuOpen && (
        <div
          id="mobile-navigation"
          className="border-t border-bronze/25 bg-ivory-surface lg:hidden"
        >
          <Container className="py-4">
            <nav aria-label={t('nav.mobileNavLabel')} className="flex flex-col gap-1">
              {PUBLIC_NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.key}
                  to={toLocalizedPath(item.path)}
                  end={Boolean(item.end)}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'border-l-2 px-3 py-2.5 text-sm transition-colors',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy',
                      isGujarati && 'font-gujarati-body leading-relaxed',
                      isActive
                        ? 'border-burgundy bg-sandstone/45 font-semibold text-burgundy'
                        : 'border-transparent text-charcoal/85 hover:border-burgundy/40 hover:bg-sandstone/25 hover:text-burgundy'
                    )
                  }
                >
                  {t(`nav.${item.key}`)}
                </NavLink>
              ))}
            </nav>

            <div className="mt-4 flex items-center justify-between border-t border-bronze/20 pt-4 sm:hidden">
              <span
                className={cn(
                  'text-xs font-medium text-charcoal/80',
                  isGujarati && 'font-gujarati-body'
                )}
              >
                {t('nav.languageSwitcherLabel')}
              </span>
              <LanguageSwitcher key={`mobile-${language}`} />
            </div>
          </Container>
        </div>
      )}
    </header>
  );
}
