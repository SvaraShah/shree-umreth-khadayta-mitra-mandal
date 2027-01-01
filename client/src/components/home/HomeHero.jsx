import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePublicSite } from '../../context/PublicSiteContext.jsx';
import { cn } from '../../utils/cn.js';
import { ButtonLink } from '../ui/Button.jsx';
import { Container } from '../ui/Container.jsx';

/**
 * Full-width editorial heritage hero featuring left-aligned serif typography on desktop,
 * warm ivory scrim readability overlay, non-misleading heritage photography, and burgundy CTA hierarchy.
 */
export function HomeHero() {
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const { settings } = usePublicSite();
  const homepage = settings.homepage || {};
  const heroUrl = settings.heroBanner?.url;
  const heroAlt = resolveField(settings.heroBanner?.alt, '').text || t('home.hero.imageAlt');
  const heroEyebrow = resolveField(homepage.heroEyebrow, '').text || t('home.hero.eyebrow');
  const heroTitle = resolveField(homepage.heroTitle, '').text || t('home.hero.title');
  const heroSubtitle = resolveField(homepage.heroSubtitle, '').text || t('home.hero.subtitle');
  const primaryCta = resolveField(homepage.heroPrimaryCtaLabel, '').text || t('home.hero.primaryCta');
  const secondaryCta =
    resolveField(homepage.heroSecondaryCtaLabel, '').text || t('home.hero.secondaryCta');
  const hasHeroPhoto = Boolean(heroUrl);
  const highlights = t('home.hero.highlights');

  return (
    <section
      aria-labelledby="home-hero-title"
      lang={language}
      className="relative flex min-h-[29rem] items-center overflow-hidden border-b border-bronze/25 bg-sandstone text-charcoal sm:min-h-[34rem] lg:min-h-[39rem]"
    >
      {hasHeroPhoto && (
        <img
          src={heroUrl}
          alt={heroAlt}
          width={1600}
          height={900}
          loading="eager"
          decoding="sync"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
      )}

      {/* Editorial warm-ivory contrast scrim ensuring WCAG contrast on left & mobile without dark boxes */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-ivory/95 via-ivory/88 to-ivory/80 md:bg-gradient-to-r md:from-ivory/96 md:via-ivory/84 md:to-ivory/25"
      />

      <Container className="relative z-10 pb-16 pt-12 sm:pb-24 sm:pt-16 lg:pb-28 lg:pt-20">
        <div className="mx-auto max-w-2xl text-center md:mx-0 md:text-left">
          <div className="inline-flex items-center gap-3 md:flex md:justify-start">
            <span aria-hidden="true" className="hidden h-px w-8 bg-burgundy/70 md:inline-block" />
            <p
              className={cn(
                'text-xs font-semibold text-burgundy',
                isGujarati
                  ? 'font-gujarati-body text-sm'
                  : 'uppercase tracking-[0.22em]'
              )}
            >
              {heroEyebrow}
            </p>
          </div>

          <h1
            id="home-hero-title"
            className={cn(
              'mt-3 font-heading text-3xl font-semibold leading-[1.12] tracking-tight text-burgundy-dark sm:text-5xl lg:text-[3.35rem]',
              isGujarati && 'font-gujarati-heading leading-snug tracking-normal'
            )}
          >
            {heroTitle}
          </h1>

          {Array.isArray(highlights) && highlights.length > 0 && (
            <ul
              aria-label={t('home.welcome.eyebrow')}
              className={cn(
                'mt-4 flex flex-col items-center gap-x-2.5 gap-y-1 text-xs font-medium text-bronze sm:flex-row sm:flex-wrap sm:justify-center sm:text-sm md:justify-start',
                isGujarati && 'font-gujarati-body'
              )}
            >
              {highlights.map((phrase, index) => (
                <li key={phrase} className="inline-flex items-center gap-2.5">
                  {index > 0 && (
                    <span aria-hidden="true" className="hidden text-bronze/60 sm:inline">
                      |
                    </span>
                  )}
                  <span>{phrase}</span>
                </li>
              ))}
            </ul>
          )}

          <p
            className={cn(
              'mt-4 max-w-xl text-base leading-relaxed text-charcoal/90 sm:text-lg',
              isGujarati ? 'font-gujarati-body leading-loose' : ''
            )}
          >
            {heroSubtitle}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5 md:justify-start">
            <ButtonLink
              to={toLocalizedPath('/about')}
              variant="burgundy"
              size="md"
              className={cn(
                'rounded-sm',
                isGujarati && 'font-gujarati-body tracking-normal'
              )}
            >
              {primaryCta} &rarr;
            </ButtonLink>
            <ButtonLink
              to={toLocalizedPath('/presidents')}
              variant="ivoryOutline"
              size="md"
              className={cn(
                'rounded-sm',
                isGujarati && 'font-gujarati-body tracking-normal'
              )}
            >
              {secondaryCta}
            </ButtonLink>
          </div>
        </div>
      </Container>
    </section>
  );
}
