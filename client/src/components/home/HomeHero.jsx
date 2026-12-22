import { useLanguage } from '../../context/LanguageContext.jsx';
import { siteSettings } from '../../data/content/mandalContent.js';
import { cn } from '../../utils/cn.js';
import { OfficialLogoSlot } from '../common/OfficialLogoSlot.jsx';
import { ButtonLink } from '../ui/Button.jsx';
import { Container } from '../ui/Container.jsx';

/**
 * Full-width heritage hero composition featuring golden-hour Indian architecture,
 * subtle charcoal/bronze vignette, glassmorphic focal panel, and bilingual CTAs.
 */
export function HomeHero() {
  const { isGujarati, t, toLocalizedPath } = useLanguage();
  const hasHeroPhoto = Boolean(siteSettings.heroImageUrl);

  return (
    <section
      aria-labelledby="home-hero-title"
      className="relative flex min-h-[28rem] items-center overflow-hidden border-b border-bronze/30 bg-charcoal text-ivory sm:min-h-[34rem] lg:min-h-[39rem]"
    >
      {hasHeroPhoto && (
        <img
          src={siteSettings.heroImageUrl}
          alt={t('brand.name')}
          width={1600}
          height={900}
          loading="eager"
          decoding="sync"
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-charcoal/65 via-charcoal/55 to-charcoal/85"
      />

      <Container className="relative z-10 py-14 sm:py-20">
        <div className="glass-charcoal mx-auto max-w-3xl px-6 py-9 text-center sm:px-10 sm:py-12">
          <div className="mb-4 flex flex-col items-center gap-3">
            <OfficialLogoSlot
              logoSrc={siteSettings.officialLogoUrl}
              alt={t('brand.name')}
              variant="dark"
            />
            <p
              className={cn(
                'text-xs font-medium text-sandstone/95',
                isGujarati ? 'font-gujarati-body' : 'uppercase tracking-[0.22em]'
              )}
            >
              {t('home.hero.eyebrow')}
            </p>
          </div>

          <h1
            id="home-hero-title"
            className={cn(
              'text-3xl font-semibold tracking-tight text-ivory sm:text-5xl lg:text-[3.25rem]',
              isGujarati && 'font-gujarati-heading leading-snug'
            )}
          >
            {t('home.hero.title')}
          </h1>

          <p
            className={cn(
              'mx-auto mt-4 max-w-2xl text-base leading-relaxed text-sandstone/95 sm:text-lg',
              isGujarati && 'font-gujarati-body'
            )}
          >
            {t('home.hero.subtitle')}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
            <ButtonLink to={toLocalizedPath('/about')} variant="ivory" size="md">
              {t('home.hero.primaryCta')}
            </ButtonLink>
            <ButtonLink to={toLocalizedPath('/presidents')} variant="glassDark" size="md">
              {t('home.hero.secondaryCta')} &rarr;
            </ButtonLink>
          </div>
        </div>
      </Container>
    </section>
  );
}
