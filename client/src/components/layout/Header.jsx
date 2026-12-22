import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { siteSettings } from '../../data/content/mandalContent.js';
import { PUBLIC_NAV_ITEMS } from '../../data/navigation.js';
import { cn } from '../../utils/cn.js';
import { LanguageSwitcher } from '../common/LanguageSwitcher.jsx';
import { OfficialLogoSlot } from '../common/OfficialLogoSlot.jsx';
import { Container } from '../ui/Container.jsx';

/**
 * Sticky glassmorphic public navigation header with desktop nav, language switcher,
 * and accessible mobile menu drawer.
 */
export function Header() {
  const { language, isGujarati, t, toLocalizedPath } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 16);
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
        'sticky top-0 z-40 transition-all duration-200',
        isScrolled
          ? 'glass-ivory border-x-0 border-t-0'
          : 'border-b border-bronze/20 bg-ivory/95 backdrop-blur-sm'
      )}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:border focus:border-bronze focus:bg-charcoal focus:px-4 focus:py-2 focus:text-sm focus:text-ivory"
      >
        {t('nav.skipToContent')}
      </a>

      <Container>
        <div className="flex min-h-18 items-center justify-between gap-4 py-2.5">
          <Link
            to={toLocalizedPath('')}
            onClick={() => setMobileMenuOpen(false)}
            className="flex min-w-0 items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
          >
            <OfficialLogoSlot
              logoSrc={siteSettings.officialLogoUrl}
              alt={t('brand.name')}
            />
            <div className="min-w-0">
              <p
                className={cn(
                  'truncate font-heading text-sm font-semibold leading-tight text-charcoal sm:text-base',
                  isGujarati ? 'font-gujarati-heading' : 'tracking-wider'
                )}
              >
                {t('brand.shortTop')}
              </p>
              <p
                className={cn(
                  'truncate text-[11px] font-medium text-bronze sm:text-xs',
                  isGujarati ? 'font-gujarati-body' : 'tracking-[0.14em]'
                )}
              >
                {t('brand.shortBottom')}
              </p>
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
                    'whitespace-nowrap border-b-2 py-1 text-sm transition-colors',
                    'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-bronze',
                    isGujarati && 'font-gujarati-body',
                    isActive
                      ? 'border-bronze font-medium text-charcoal'
                      : 'border-transparent text-charcoal/80 hover:border-bronze/40 hover:text-charcoal'
                  )
                }
              >
                {t(`nav.${item.key}`)}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <div className="hidden sm:block">
              <LanguageSwitcher />
            </div>

            <button
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
              aria-label={mobileMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center border border-bronze/35 bg-sandstone/40 text-charcoal transition-colors hover:border-bronze lg:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
            >
              <span className="sr-only">
                {mobileMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              </span>
              {mobileMenuOpen ? (
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75">
                  <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                </svg>
              ) : (
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75">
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
          className="border-t border-bronze/25 bg-ivory/95 backdrop-blur-md lg:hidden"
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
                      isGujarati && 'font-gujarati-body',
                      isActive
                        ? 'border-bronze bg-sandstone/50 font-medium text-charcoal'
                        : 'border-transparent text-charcoal/85 hover:border-bronze/40 hover:bg-sandstone/30'
                    )
                  }
                >
                  {t(`nav.${item.key}`)}
                </NavLink>
              ))}
            </nav>

            <div className="mt-4 flex items-center justify-between border-t border-bronze/20 pt-4 sm:hidden">
              <span className="text-xs font-medium text-charcoal/75">
                {t('footer.languageHeading')}
              </span>
              <LanguageSwitcher key={`mobile-${language}`} />
            </div>
          </Container>
        </div>
      )}
    </header>
  );
}
