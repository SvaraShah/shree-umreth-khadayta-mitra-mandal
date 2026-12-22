import { PageBanner } from '../../components/common/PageBanner.jsx';
import { ResponsiveImage } from '../../components/common/ResponsiveImage.jsx';
import { ButtonLink } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Container } from '../../components/ui/Container.jsx';
import { Section } from '../../components/ui/Section.jsx';
import { SectionHeading } from '../../components/ui/SectionHeading.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { aboutPageContent, siteSettings } from '../../data/content/mandalContent.js';

function PrincipleIcon({ type }) {
  const paths = {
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

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-6 w-6 text-bronze"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[type]}
    </svg>
  );
}

export default function AboutPage() {
  const { language, t, resolveField, toLocalizedPath } = useLanguage();

  const intro = resolveField(aboutPageContent.introduction);
  const history = resolveField(aboutPageContent.history);
  const establishmentYear = resolveField(aboutPageContent.establishmentYear);
  const vision = resolveField(aboutPageContent.vision);
  const mission = resolveField(aboutPageContent.mission);
  const values = resolveField(aboutPageContent.values);

  return (
    <>
      <PageBanner
        title={t('about.title')}
        subtitle={t('about.subtitle')}
        backgroundImage={siteSettings.bannerImages.heritage}
        lang={language}
        breadcrumbs={[
          { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
          { label: t('about.title') },
        ]}
      />

      {/* Asymmetric Editorial Journey & History Section */}
      <Section variant="ivory" spacing="lg">
        <Container>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <ResponsiveImage
                src={siteSettings.aboutImageUrl}
                alt={t('about.journeyTitle')}
                placeholderLabel={t('common.photoRequired')}
                lang={language}
              />
            </div>

            <div className="space-y-6 lg:col-span-7">
              <SectionHeading
                eyebrow={t('about.journeyEyebrow')}
                title={t('about.journeyTitle')}
                description={intro.text}
                lang={language}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Card variant="sandstone" padding="md">
                  <p className="text-xs font-medium uppercase tracking-wider text-bronze">
                    {t('about.establishmentTitle')}
                  </p>
                  <p className="mt-2 text-sm font-medium text-charcoal">
                    {t('about.establishmentYearLabel')}:{' '}
                    <span className="font-normal text-charcoal/85">{establishmentYear.text}</span>
                  </p>
                </Card>

                <Card variant="subtle" padding="md">
                  <p className="text-xs font-medium uppercase tracking-wider text-bronze">
                    {t('about.historyTitle')}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-charcoal/85">
                    {history.text}
                  </p>
                </Card>
              </div>
            </div>
          </div>
        </Container>
      </Section>

      {/* Vision, Mission, Core Values */}
      <Section variant="sandstone" spacing="lg" bordered className="pb-8 sm:pb-10 lg:pb-12">
        <Container>
          <SectionHeading
            eyebrow={t('about.pillarsEyebrow')}
            title={t('about.pillarsTitle')}
            align="center"
            lang={language}
          />

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            <Card variant="default" padding="lg" className="glass-panel text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center border border-bronze/30 bg-ivory">
                <PrincipleIcon type="vision" />
              </div>
              <h3 className="text-xl font-semibold text-charcoal">
                {t('about.visionTitle')}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-charcoal/85">
                {vision.text}
              </p>
            </Card>

            <Card variant="default" padding="lg" className="glass-panel text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center border border-bronze/30 bg-ivory">
                <PrincipleIcon type="mission" />
              </div>
              <h3 className="text-xl font-semibold text-charcoal">
                {t('about.missionTitle')}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-charcoal/85">
                {mission.text}
              </p>
            </Card>

            <Card variant="default" padding="lg" className="glass-panel text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center border border-bronze/30 bg-ivory">
                <PrincipleIcon type="values" />
              </div>
              <h3 className="text-xl font-semibold text-charcoal">
                {t('about.valuesTitle')}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-charcoal/85">
                {values.text}
              </p>
            </Card>
          </div>

          {siteSettings.decorativeImages?.skylineEtching && (
            <div className="mt-10 overflow-hidden">
              <img
                src={siteSettings.decorativeImages.skylineEtching}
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

      {/* Social & Cultural Initiatives */}
      <Section variant="ivory" spacing="lg">
        <Container>
          <SectionHeading
            eyebrow={t('about.initiativesEyebrow')}
            title={t('about.initiativesTitle')}
            lang={language}
          />

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {aboutPageContent.initiatives.map((item) => {
              const title = resolveField(item.title);
              const description = resolveField(item.description);
              return (
                <Card key={item.id} variant="sandstone" padding="md" interactive>
                  <h3 className="text-xl font-semibold text-charcoal" lang={title.resolvedLang}>
                    {title.text}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-charcoal/80" lang={description.resolvedLang}>
                    {description.text}
                  </p>
                </Card>
              );
            })}
          </div>
        </Container>
      </Section>

      {/* Closing CTA */}
      <Section variant="charcoal" spacing="md">
        <Container>
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold text-ivory sm:text-3xl">
                {t('about.ctaTitle')}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-sandstone/85 sm:text-base">
                {t('about.ctaDescription')}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <ButtonLink to={toLocalizedPath('/presidents')} variant="ivory" size="md">
                {t('about.ctaPresidents')}
              </ButtonLink>
              <ButtonLink to={toLocalizedPath('/contact')} variant="glassDark" size="md">
                {t('about.ctaContact')}
              </ButtonLink>
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}
