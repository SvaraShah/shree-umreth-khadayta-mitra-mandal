import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePublicSite } from '../../context/PublicSiteContext.jsx';
import { PUBLIC_NAV_ITEMS } from '../../data/navigation.js';
import { cn } from '../../utils/cn.js';
import { LanguageSwitcher } from '../common/LanguageSwitcher.jsx';
import { OfficialLogoSlot } from '../common/OfficialLogoSlot.jsx';
import { Container } from '../ui/Container.jsx';

/**
 * Heritage-inspired dark-burgundy footer presenting official Mandal branding,
 * public navigation, verified/placeholder contact details, social links if present,
 * and bilingual language controls.
 */
export function Footer() {
  const { isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const { settings } = usePublicSite();
  const address = resolveField(settings.contact.address);
  const email = resolveField(settings.contact.email);
  const phone = resolveField(settings.contact.phone);
  const logoAlt = resolveField(settings.officialLogo?.alt, '').text || t('brand.name');
  const mandalName = resolveField(settings.mandalName, '').text || t('brand.name');
  const tagline = resolveField(settings.tagline, '').text || t('brand.tagline');
  const heroSubtitle =
    resolveField(settings.homepage?.heroSubtitle, '').text ||
    t('home.hero.subtitle');
  const socialLinks = Array.isArray(settings.contact.socialLinks)
    ? settings.contact.socialLinks.filter((item) => item?.url && item?.label)
    : [];

  const primaryLinks = PUBLIC_NAV_ITEMS.slice(0, 4);
  const secondaryLinks = PUBLIC_NAV_ITEMS.slice(4);

  return (
    <footer className="border-t-2 border-bronze/60 bg-burgundy-dark text-ivory">
      <Container className="py-12 sm:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <OfficialLogoSlot
                logoSrc={settings.officialLogo?.url}
                alt={logoAlt}
                size="md"
                variant="dark"
              />
              <div className="min-w-0">
                <p
                  className={cn(
                    'font-heading text-base font-semibold leading-snug text-ivory sm:text-lg',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {mandalName}
                </p>
                <p
                  className={cn(
                    'mt-0.5 text-xs text-sandstone/85',
                    isGujarati && 'font-gujarati-body'
                  )}
                >
                  {tagline}
                </p>
              </div>
            </div>
            <p
              className={cn(
                'text-xs leading-relaxed text-sandstone/85',
                isGujarati && 'font-gujarati-body leading-loose'
              )}
            >
              {heroSubtitle}
            </p>
          </div>

          <div>
            <h2
              className={cn(
                'border-b border-bronze/35 pb-2 text-xs font-semibold text-sandstone',
                isGujarati
                  ? 'font-gujarati-heading text-sm'
                  : 'uppercase tracking-[0.16em]'
              )}
            >
              {t('footer.quickLinks')}
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {primaryLinks.map((item) => (
                <li key={item.key}>
                  <Link
                    to={toLocalizedPath(item.path)}
                    className={cn(
                      'inline-block text-sandstone/90 transition-colors hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory',
                      isGujarati && 'font-gujarati-body'
                    )}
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
                'border-b border-bronze/35 pb-2 text-xs font-semibold text-sandstone',
                isGujarati
                  ? 'font-gujarati-heading text-sm'
                  : 'uppercase tracking-[0.16em]'
              )}
            >
              {t('footer.leadershipLinks')}
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {secondaryLinks.map((item) => (
                <li key={item.key}>
                  <Link
                    to={toLocalizedPath(item.path)}
                    className={cn(
                      'inline-block text-sandstone/90 transition-colors hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory',
                      isGujarati && 'font-gujarati-body'
                    )}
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
                'border-b border-bronze/35 pb-2 text-xs font-semibold text-sandstone',
                isGujarati
                  ? 'font-gujarati-heading text-sm'
                  : 'uppercase tracking-[0.16em]'
              )}
            >
              {t('footer.contactHeading')}
            </h2>
            <dl
              className={cn(
                'space-y-2 text-xs leading-relaxed text-sandstone/90',
                isGujarati && 'font-gujarati-body'
              )}
            >
              <div>
                <dt className="font-semibold text-ivory">
                  {t('contact.addressLabel')}:
                </dt>
                <dd lang={address.resolvedLang}>{address.text}</dd>
              </div>
              <div>
                <dt className="font-semibold text-ivory">
                  {t('contact.phoneLabel')}:
                </dt>
                <dd lang={phone.resolvedLang}>{phone.text}</dd>
              </div>
              <div>
                <dt className="font-semibold text-ivory">
                  {t('contact.emailLabel')}:
                </dt>
                <dd lang={email.resolvedLang}>{email.text}</dd>
              </div>
            </dl>

            {socialLinks.length > 0 && (
              <div className="pt-1">
                <p
                  className={cn(
                    'text-xs font-semibold text-ivory',
                    isGujarati && 'font-gujarati-body'
                  )}
                >
                  {t('contact.socialLabel')}:
                </p>
                <ul className="mt-1.5 flex flex-wrap gap-3 text-xs">
                  {socialLinks.map((social) => (
                    <li key={social.url}>
                      <a
                        href={social.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sandstone underline underline-offset-4 transition-colors hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
                      >
                        {social.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="pt-1">
              <LanguageSwitcher variant="dark" />
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-ivory/20 pt-6 text-xs text-sandstone/85 sm:flex-row sm:items-center">
          <p className={cn(isGujarati && 'font-gujarati-body')}>
            &copy; {new Date().getFullYear()} {mandalName}. {t('brand.copyrightSuffix')}
          </p>
          <Link
            to="/system-status"
            className={cn(
              'text-sandstone/80 transition-colors hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory',
              isGujarati && 'font-gujarati-body'
            )}
          >
            {t('common.systemDiagnosticsLink')}
          </Link>
        </div>
      </Container>
    </footer>
  );
}
