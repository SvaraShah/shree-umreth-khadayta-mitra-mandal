import { Link } from 'react-router-dom';
import { LanguageSwitcher } from '../common/LanguageSwitcher.jsx';
import { OfficialLogoSlot } from '../common/OfficialLogoSlot.jsx';
import { Container } from '../ui/Container.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { siteSettings } from '../../data/content/mandalContent.js';
import { cn } from '../../utils/cn.js';

/**
 * Heritage-aligned standalone shell for Phase 3B.2 authentication and account screens.
 * Intentionally excludes the full admin navigation layout planned for Milestone 3B.3.
 */
export function AdminAuthShell({
  children,
  maxWidth = 'narrow',
  headerActions = null,
}) {
  const { isGujarati, t, toLocalizedPath } = useLanguage();

  return (
    <div className="flex min-h-screen flex-col bg-ivory text-charcoal">
      <header className="border-b border-bronze/25 bg-ivory-surface heritage-header-shadow">
        <Container>
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <OfficialLogoSlot
                logoSrc={siteSettings.officialLogoUrl}
                alt={t('brand.name')}
                size="sm"
              />
              <div className="min-w-0">
                <p
                  className={cn(
                    'truncate font-heading text-base font-semibold text-burgundy-dark sm:text-lg',
                    isGujarati && 'font-gujarati-heading leading-snug'
                  )}
                >
                  {t('brand.name')}
                </p>
                <p
                  className={cn(
                    'truncate text-xs text-bronze',
                    isGujarati
                      ? 'font-gujarati-body'
                      : 'uppercase tracking-[0.14em]'
                  )}
                >
                  {t('adminAuth.portalLabel')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <LanguageSwitcher />
              <Link
                to={toLocalizedPath('')}
                className={cn(
                  'rounded-sm border border-bronze/35 bg-ivory px-3 py-1.5 text-xs font-medium text-charcoal transition-colors hover:border-burgundy hover:text-burgundy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy',
                  isGujarati && 'font-gujarati-body'
                )}
              >
                {t('adminAuth.backToWebsite')}
              </Link>
              {headerActions}
            </div>
          </div>
        </Container>
      </header>

      <main id="main-content" className="flex flex-1 items-start py-10 sm:py-14">
        <Container size={maxWidth}>{children}</Container>
      </main>
    </div>
  );
}
