import { CommunityCtaSection } from '../../components/common/CommunityCtaSection.jsx';
import { PageBanner } from '../../components/common/PageBanner.jsx';
import { ResponsiveImage } from '../../components/common/ResponsiveImage.jsx';
import { SeoHead } from '../../components/common/SeoHead.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Container } from '../../components/ui/Container.jsx';
import { Section } from '../../components/ui/Section.jsx';
import { SectionHeading } from '../../components/ui/SectionHeading.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePublicSite } from '../../context/PublicSiteContext.jsx';
import { aboutPageContent as defaultAboutContent } from '../../data/content/mandalContent.js';
import { cn } from '../../utils/cn.js';

const PRINCIPLE_PATHS = {
  vision: (
    <>
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  mission: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2" />
    </>
  ),
  values: (
    <path d="M12 3c2.2 2.6 3.5 5.2 3.5 7.5a3.5 3.5 0 0 1-7 0C8.5 8.2 9.8 5.6 12 3Zm-6 9c2.5.4 4.4 1.6 5.5 3.5-2.2 1.2-4.8 1-6.5-.8A4.2 4.2 0 0 1 6 12Zm12 0a4.2 4.2 0 0 1 1 2.7c-1.7 1.8-4.3 2-6.5.8 1.1-1.9 3-3.1 5.5-3.5Z" />
  ),
};

function PrincipleIcon({ type }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-6 w-6 text-burgundy"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PRINCIPLE_PATHS[type]}
    </svg>
  );
}

export default function AboutPage({ pageContent: propPageContent }) {
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const { settings, aboutPage: contextAboutPage, aboutPageStatus } = usePublicSite();

  const isLoadingPage = !propPageContent && aboutPageStatus === 'loading';
  const isPendingPublication = !propPageContent && aboutPageStatus === 'unpublished';
  const pageContent = propPageContent || contextAboutPage || defaultAboutContent;

  const pageTitle = pageContent?.title
    ? resolveField(pageContent.title, '').text || t('about.title')
    : t('about.title');
  const pageSubtitle = pageContent?.subtitle
    ? resolveField(pageContent.subtitle, '').text || t('about.subtitle')
    : t('about.subtitle');
  const aboutAlt =
    resolveField(settings.aboutImage?.alt, '').text || t('home.intro.imageAlt');

  if (isLoadingPage) {
    return (
      <>
        <SeoHead
          title={t('about.title')}
          description={t('about.subtitle')}
          ogImageUrl={settings.bannerImages.heritage?.url || undefined}
        />
        <PageBanner
          title={t('about.title')}
          subtitle={t('about.subtitle')}
          backgroundImage={settings.bannerImages.heritage?.url}
          lang={language}
          breadcrumbs={[
            { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
            { label: t('about.title') },
          ]}
        />
        <Section variant="ivory" spacing="lg">
          <Container>
            <StatusState
              variant="loading"
              title={t('common.loadingSection')}
              lang={language}
              className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
            />
          </Container>
        </Section>
      </>
    );
  }

  if (isPendingPublication) {
    return (
      <>
        <SeoHead
          title={t('about.title')}
          description={t('about.subtitle')}
          ogImageUrl={settings.bannerImages.heritage?.url || undefined}
        />
        <PageBanner
          title={t('about.title')}
          subtitle={t('about.subtitle')}
          backgroundImage={settings.bannerImages.heritage?.url}
          lang={language}
          breadcrumbs={[
            { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
            { label: t('about.title') },
          ]}
        />
        <Section variant="ivory" spacing="lg">
          <Container>
            <StatusState
              variant="info"
              title={t('about.pendingPublicationTitle')}
              message={t('about.pendingPublicationMessage')}
              lang={language}
            />
          </Container>
        </Section>
        <CommunityCtaSection
          variant="sandstone"
          eyebrow={t('about.ctaEyebrow')}
          title={t('about.ctaTitle')}
          description={t('about.ctaDescription')}
          primaryAction={{
            to: toLocalizedPath('/presidents'),
            label: t('about.ctaPresidents'),
          }}
          secondaryAction={{
            to: toLocalizedPath('/contact'),
            label: t('about.ctaContact'),
          }}
        />
      </>
    );
  }

  const intro = resolveField(pageContent.introduction);
  const history = resolveField(pageContent.history);
  const establishmentYear = resolveField(pageContent.establishmentYear);
  const vision = resolveField(pageContent.vision);
  const mission = resolveField(pageContent.mission);
  const values = resolveField(pageContent.values);
  const seoTitle = resolveField(pageContent.seo?.metaTitle, '').text || pageTitle;
  const seoDesc =
    resolveField(pageContent.seo?.metaDescription, '').text || pageSubtitle;
  const seoImageUrl = pageContent.seo?.ogImage?.url || undefined;

  const principleCards = [
    { key: 'vision', title: t('about.visionTitle'), field: vision },
    { key: 'mission', title: t('about.missionTitle'), field: mission },
    { key: 'values', title: t('about.valuesTitle'), field: values },
  ];

  return (
    <>
      <SeoHead title={seoTitle} description={seoDesc} ogImageUrl={seoImageUrl} />
      {/* 1. Heritage Page Banner */}
      <PageBanner
        title={pageTitle}
        subtitle={pageSubtitle}
        backgroundImage={settings.bannerImages.heritage?.url}
        lang={language}
        breadcrumbs={[
          { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
          { label: pageTitle },
        ]}
      />

      {/* 2. Introduction to the Mandal (7/5 Editorial Split) */}
      <Section variant="ivory" spacing="lg">
        <Container>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div className="space-y-5 lg:col-span-7">
              <div>
                <SectionHeading
                  eyebrow={t('about.journeyEyebrow')}
                  title={t('about.journeyTitle')}
                  lang={language}
                  titleId="about-journey-heading"
                />
                <div aria-hidden="true" className="mt-3 h-0.5 w-14 bg-burgundy" />
              </div>

              <p
                lang={intro.resolvedLang}
                className={cn(
                  'text-base leading-relaxed text-charcoal/90 sm:text-lg',
                  intro.resolvedLang === 'gu' && 'font-gujarati-body leading-loose'
                )}
              >
                {intro.text}
              </p>

              <p
                className={cn(
                  'text-sm leading-relaxed text-charcoal/80 sm:text-base',
                  isGujarati && 'font-gujarati-body leading-loose'
                )}
              >
                {t('home.intro.supportingParagraph')}
              </p>
            </div>

            <div className="lg:col-span-5">
              <figure className="overflow-hidden rounded-sm border border-bronze/25 bg-ivory-surface p-2 heritage-card-shadow">
                <ResponsiveImage
                  src={settings.aboutImage?.url}
                  alt={aboutAlt}
                  aspect="landscape"
                  placeholderLabel={t('common.photoRequired')}
                  lang={language}
                  className="border-0"
                />
                <figcaption
                  className={cn(
                    'mt-2 px-1 py-0.5 text-center text-xs text-charcoal/70',
                    isGujarati && 'font-gujarati-body'
                  )}
                >
                  {t('home.intro.imageCaption')}
                </figcaption>
              </figure>
            </div>
          </div>
        </Container>
      </Section>

      {/* 3. Community History & Establishment Info */}
      <Section variant="sandstone" spacing="md" bordered>
        <Container>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            <Card
              variant="default"
              padding="lg"
              className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow md:col-span-5"
            >
              <p
                className={cn(
                  'text-xs font-semibold text-burgundy',
                  isGujarati ? 'font-gujarati-body text-sm' : 'uppercase tracking-wider'
                )}
              >
                {t('about.establishmentTitle')}
              </p>
              <p
                className={cn(
                  'mt-3 font-heading text-xl font-semibold text-charcoal',
                  isGujarati && 'font-gujarati-heading'
                )}
              >
                {t('about.establishmentYearLabel')}
              </p>
              <p
                lang={establishmentYear.resolvedLang}
                className={cn(
                  'mt-2 text-sm leading-relaxed text-charcoal/85',
                  establishmentYear.resolvedLang === 'gu' && 'font-gujarati-body leading-loose'
                )}
              >
                {establishmentYear.text}
              </p>
            </Card>

            <Card
              variant="default"
              padding="lg"
              className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow md:col-span-7"
            >
              <p
                className={cn(
                  'text-xs font-semibold text-burgundy',
                  isGujarati ? 'font-gujarati-body text-sm' : 'uppercase tracking-wider'
                )}
              >
                {t('about.historyTitle')}
              </p>
              <p
                lang={history.resolvedLang}
                className={cn(
                  'mt-3 text-sm leading-relaxed text-charcoal/85 sm:text-base',
                  history.resolvedLang === 'gu' && 'font-gujarati-body leading-loose'
                )}
              >
                {history.text}
              </p>
            </Card>
          </div>
        </Container>
      </Section>

      {/* 4 & 5. Mission, Vision & Core Values */}
      <Section variant="ivory" spacing="lg" className="pb-12 sm:pb-14">
        <Container>
          <SectionHeading
            eyebrow={t('about.pillarsEyebrow')}
            title={t('about.pillarsTitle')}
            align="center"
            lang={language}
            titleId="about-pillars-heading"
          />

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {principleCards.map((item) => (
              <Card
                key={item.key}
                variant="default"
                padding="lg"
                className="flex flex-col items-center rounded-sm border-bronze/30 border-t-2 border-t-burgundy bg-ivory-surface text-center heritage-card-shadow"
              >
                <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-sm border border-bronze/30 bg-ivory">
                  <PrincipleIcon type={item.key} />
                </div>
                <h3
                  className={cn(
                    'font-heading text-xl font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {item.title}
                </h3>
                <p
                  lang={item.field.resolvedLang}
                  className={cn(
                    'mt-2.5 text-sm leading-relaxed text-charcoal/85',
                    item.field.resolvedLang === 'gu' && 'font-gujarati-body leading-loose'
                  )}
                >
                  {item.field.text}
                </p>
              </Card>
            ))}
          </div>

          {settings.decorativeImages?.skylineEtching && (
            <div className="mt-10 overflow-hidden">
              <img
                src={settings.decorativeImages.skylineEtching}
                alt=""
                aria-hidden="true"
                width={1440}
                height={360}
                loading="lazy"
                className="mx-auto max-h-36 w-full max-w-5xl object-contain mix-blend-multiply opacity-75"
              />
            </div>
          )}
        </Container>
      </Section>

      {/* 6. Community Purpose & Initiatives */}
      <Section variant="sandstone" spacing="lg" bordered>
        <Container>
          <SectionHeading
            eyebrow={t('about.initiativesEyebrow')}
            title={t('about.initiativesTitle')}
            description={t('about.initiativesDescription')}
            lang={language}
            titleId="about-initiatives-heading"
          />

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {(pageContent.initiatives || []).map((item) => {
              const title = resolveField(item.title);
              const description = resolveField(item.description);
              return (
                <Card
                  key={item.id}
                  variant="default"
                  padding="md"
                  interactive
                  className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow hover:border-burgundy/40"
                >
                  <h3
                    lang={title.resolvedLang}
                    className={cn(
                      'font-heading text-xl font-semibold text-burgundy-dark',
                      title.resolvedLang === 'gu' && 'font-gujarati-heading'
                    )}
                  >
                    {title.text}
                  </h3>
                  <p
                    lang={description.resolvedLang}
                    className={cn(
                      'mt-2.5 text-sm leading-relaxed text-charcoal/80',
                      description.resolvedLang === 'gu' && 'font-gujarati-body leading-loose'
                    )}
                  >
                    {description.text}
                  </p>
                </Card>
              );
            })}
          </div>
        </Container>
      </Section>

      {/* 7. Community Engagement CTA */}
      <CommunityCtaSection
        variant="ivory"
        eyebrow={t('about.ctaEyebrow')}
        title={t('about.ctaTitle')}
        description={t('about.ctaDescription')}
        primaryAction={{
          to: toLocalizedPath('/presidents'),
          label: t('about.ctaPresidents'),
        }}
        secondaryAction={{
          to: toLocalizedPath('/contact'),
          label: t('about.ctaContact'),
        }}
      />
    </>
  );
}
