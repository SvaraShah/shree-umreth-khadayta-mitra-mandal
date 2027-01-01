import { CommunityCtaSection } from '../../components/common/CommunityCtaSection.jsx';
import { PageBanner } from '../../components/common/PageBanner.jsx';
import { SeoHead } from '../../components/common/SeoHead.jsx';
import { PresidentCard } from '../../components/leadership/PresidentCard.jsx';
import { Container } from '../../components/ui/Container.jsx';
import { Section } from '../../components/ui/Section.jsx';
import { SectionHeading } from '../../components/ui/SectionHeading.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePublicSite } from '../../context/PublicSiteContext.jsx';
import {
  getPublishedPresidentsData,
  persons as defaultPersons,
  presidentTenures as defaultTenures,
} from '../../data/content/mandalContent.js';
import { cn } from '../../utils/cn.js';

export default function PresidentsPage({
  persons: propPersons,
  tenures: propTenures,
}) {
  const { language, isGujarati, t, toLocalizedPath } = useLanguage();
  const { settings, presidentsData, moduleStates, reloadPublicSite } = usePublicSite();
  const isManagedByContext = propPersons === undefined && propTenures === undefined;
  const showLoading = isManagedByContext && moduleStates.presidents === 'loading';
  const showError = isManagedByContext && moduleStates.presidents === 'error';

  const persons =
    propPersons !== undefined
      ? propPersons
      : presidentsData.persons?.length > 0
      ? presidentsData.persons
      : defaultPersons;
  const tenures =
    propTenures !== undefined
      ? propTenures
      : presidentsData.tenures?.length > 0
      ? presidentsData.tenures
      : defaultTenures;
  const { currentPresident, timeline } = getPublishedPresidentsData(persons, tenures);

  return (
    <>
      <SeoHead
        title={t('presidents.title')}
        description={t('presidents.subtitle')}
        ogImageUrl={settings.bannerImages.heritage?.url || undefined}
      />
      <PageBanner
        title={t('presidents.title')}
        subtitle={t('presidents.subtitle')}
        backgroundImage={settings.bannerImages.heritage?.url}
        lang={language}
        breadcrumbs={[
          { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
          { label: t('presidents.title') },
        ]}
      />

      <Section variant="ivory" spacing="lg">
        <Container>
          <SectionHeading
            eyebrow={t('presidents.introEyebrow')}
            title={t('presidents.introTitle')}
            description={t('presidents.introDescription')}
            align="center"
            lang={language}
            titleId="presidents-intro-heading"
          />

          {showLoading ? (
            <div className="mx-auto mt-10 max-w-3xl">
              <StatusState
                variant="loading"
                title={t('common.loadingSection')}
                lang={language}
                className="rounded-sm bg-ivory-surface border-bronze/30 heritage-card-shadow"
              />
            </div>
          ) : showError ? (
            <div className="mx-auto mt-10 max-w-3xl">
              <StatusState
                variant="error"
                title={t('common.moduleErrorTitle')}
                message={t('common.moduleErrorMessage')}
                actionLabel={t('common.retry')}
                onAction={reloadPublicSite}
                lang={language}
                className="rounded-sm bg-ivory-surface border-bronze/30 heritage-card-shadow"
              />
            </div>
          ) : timeline.length === 0 ? (
            <div className="mx-auto mt-10 max-w-3xl">
              <StatusState
                variant="empty"
                title={t('presidents.emptyTitle')}
                message={t('presidents.emptyMessage')}
                lang={language}
                className="rounded-sm bg-ivory-surface border-bronze/30 heritage-card-shadow"
              />
            </div>
          ) : (
            <div className="mt-12 space-y-14">
              {currentPresident && (
                <section aria-labelledby="current-president-heading" className="space-y-4">
                  <div className="flex items-center gap-3">
                    <span aria-hidden="true" className="h-5 w-1 bg-burgundy" />
                    <h2
                      id="current-president-heading"
                      className={cn(
                        'font-heading text-2xl font-semibold text-burgundy-dark',
                        isGujarati && 'font-gujarati-heading'
                      )}
                    >
                      {t('presidents.currentHighlightTitle')}
                    </h2>
                  </div>
                  <PresidentCard tenure={currentPresident} highlighted />
                </section>
              )}

              <section aria-labelledby="presidents-timeline-heading" className="space-y-6">
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="h-5 w-1 bg-bronze" />
                  <h2
                    id="presidents-timeline-heading"
                    className={cn(
                      'font-heading text-2xl font-semibold text-charcoal',
                      isGujarati && 'font-gujarati-heading'
                    )}
                  >
                    {t('presidents.timelineTitle')}
                  </h2>
                </div>

                <ol className="relative space-y-8 border-l-2 border-burgundy/30 pl-5 sm:pl-9">
                  {timeline.map((tenure) => {
                    const yearRange = `${tenure.fromYear} – ${
                      tenure.isCurrent ? t('presidents.presentLabel') : tenure.toYear
                    }`;

                    return (
                      <li key={tenure._id} className="relative space-y-2.5">
                        <span
                          aria-hidden="true"
                          className={cn(
                            'absolute -left-[1.7rem] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-ivory sm:-left-[2.7rem]',
                            tenure.isCurrent ? 'bg-burgundy' : 'bg-bronze'
                          )}
                        />
                        <p
                          className={cn(
                            'inline-flex items-center border border-bronze/30 bg-sandstone/45 px-2.5 py-0.5 text-xs font-semibold text-burgundy',
                            isGujarati && 'font-gujarati-body'
                          )}
                        >
                          {yearRange}
                        </p>
                        <PresidentCard tenure={tenure} />
                      </li>
                    );
                  })}
                </ol>
              </section>
            </div>
          )}
        </Container>
      </Section>

      <CommunityCtaSection
        variant="sandstone"
        bordered
        eyebrow={t('home.leadership.eyebrow')}
        title={t('about.ctaTitle')}
        description={t('about.ctaDescription')}
        primaryAction={{
          to: toLocalizedPath('/committee'),
          label: t('presidents.emptyCtaCommittee'),
        }}
        secondaryAction={{
          to: toLocalizedPath('/contact'),
          label: t('presidents.emptyCtaContact'),
        }}
      />
    </>
  );
}
