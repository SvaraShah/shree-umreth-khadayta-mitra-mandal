import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { siteSettings } from '../../data/content/mandalContent.js';
import { PUBLIC_NAV_ITEMS } from '../../data/navigation.js';
import { cn } from '../../utils/cn.js';
import { LanguageSwitcher } from '../common/LanguageSwitcher.jsx';
import { OfficialLogoSlot } from '../common/OfficialLogoSlot.jsx';
import { Container } from '../ui/Container.jsx';

/**
 * Editorial dark-charcoal footer displaying brand identity, navigation, verified/placeholder
 * contact summary, language controls, and copyright notice.
 */
export function Footer() {
  const { isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const address = resolveField(siteSettings.contact.address);
  const email = resolveField(siteSettings.contact.email);
  const phone = resolveField(siteSettings.contact.phone);

  const primaryLinks = PUBLIC_NAV_ITEMS.slice(0, 4);
  const secondaryLinks = PUBLIC_NAV_ITEMS.slice(4);

  return (
    <footer className="border-t border-bronze/35 bg-charcoal text-ivory">
      <Container className="py-12 sm:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <OfficialLogoSlot
                logoSrc={siteSettings.officialLogoUrl}
                alt={t('brand.name')}
                variant="dark"
              />
              <div>
                <p
                  className={cn(
                    'font-heading text-base font-semibold text-ivory',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('brand.name')}
                </p>
                <p className="text-xs text-sandstone/75">{t('brand.tagline')}</p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-sandstone/75">
              {t('home.hero.subtitle')}
            </p>
          </div>

          <div>
            <h2
              className={cn(
                'text-sm font-semibold text-sandstone',
                isGujarati ? 'font-gujarati-heading' : 'uppercase tracking-[0.16em]'
              )}
            >
              {t('footer.quickLinks')}
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {primaryLinks.map((item) => (
                <li key={item.key}>
                  <Link
                    to={toLocalizedPath(item.path)}
                    className="text-sandstone/85 transition-colors hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
                  >
                    {t(`nav.${item.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2
              className={cn(
                'text-sm font-semibold text-sandstone',
                isGujarati ? 'font-gujarati-heading' : 'uppercase tracking-[0.16em]'
              )}
            >
              {t('footer.leadershipLinks')}
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {secondaryLinks.map((item) => (
                <li key={item.key}>
                  <Link
                    to={toLocalizedPath(item.path)}
                    className="text-sandstone/85 transition-colors hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
                  >
                    {t(`nav.${item.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4">
            <h2
              className={cn(
                'text-sm font-semibold text-sandstone',
                isGujarati ? 'font-gujarati-heading' : 'uppercase tracking-[0.16em]'
              )}
            >
              {t('footer.contactHeading')}
            </h2>
            <dl className="space-y-2 text-xs leading-relaxed text-sandstone/80">
              <div>
                <dt className="font-medium text-sandstone">{t('contact.addressLabel')}:</dt>
                <dd lang={address.resolvedLang}>{address.text}</dd>
              </div>
              <div>
                <dt className="font-medium text-sandstone">{t('contact.phoneLabel')}:</dt>
                <dd lang={phone.resolvedLang}>{phone.text}</dd>
              </div>
              <div>
                <dt className="font-medium text-sandstone">{t('contact.emailLabel')}:</dt>
                <dd lang={email.resolvedLang}>{email.text}</dd>
              </div>
            </dl>
            <div className="pt-1">
              <LanguageSwitcher variant="dark" />
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-ivory/15 pt-6 text-xs text-sandstone/75 sm:flex-row sm:items-center">
          <p>
            &copy; {new Date().getFullYear()} {t('brand.copyright')}
          </p>
          <Link
            to="/system-status"
            className="text-sandstone/70 transition-colors hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
          >
            {t('common.systemDiagnosticsLink')}
          </Link>
        </div>
      </Container>
    </footer>
  );
}
