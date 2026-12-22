import { PageBanner } from '../../components/common/PageBanner.jsx';
import { PresidentCard } from '../../components/leadership/PresidentCard.jsx';
import { Container } from '../../components/ui/Container.jsx';
import { Section } from '../../components/ui/Section.jsx';
import { SectionHeading } from '../../components/ui/SectionHeading.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  getPublishedPresidentsData,
  persons as defaultPersons,
  presidentTenures as defaultTenures,
  siteSettings,
} from '../../data/content/mandalContent.js';

export default function PresidentsPage({
  persons = defaultPersons,
  tenures = defaultTenures,
}) {
  const { language, t, toLocalizedPath } = useLanguage();
  const { currentPresident, timeline } = getPublishedPresidentsData(persons, tenures);

  return (
    <>
      <PageBanner
        title={t('presidents.title')}
        subtitle={t('presidents.subtitle')}
        backgroundImage={siteSettings.bannerImages.heritage}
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
          />

          {timeline.length === 0 ? (
            <div className="mt-10">
              <StatusState
                variant="empty"
                title={t('presidents.emptyTitle')}
                message={t('presidents.emptyMessage')}
                lang={language}
              />
            </div>
          ) : (
            <div className="mt-12 space-y-12">
              {currentPresident && (
                <section aria-labelledby="current-president-heading" className="space-y-4">
                  <h2
                    id="current-president-heading"
                    className="text-2xl font-semibold text-charcoal"
                  >
                    {t('presidents.currentHighlightTitle')}
                  </h2>
                  <PresidentCard tenure={currentPresident} highlighted />
                </section>
              )}

              <section aria-labelledby="presidents-timeline-heading" className="space-y-6">
                <h2
                  id="presidents-timeline-heading"
                  className="text-2xl font-semibold text-charcoal"
                >
                  {t('presidents.timelineTitle')}
                </h2>

                <ol className="relative space-y-8 border-l-2 border-bronze/40 pl-6 sm:pl-10">
                  {timeline.map((tenure) => (
                    <li key={tenure._id} className="relative">
                      <span
                        aria-hidden="true"
                        className="absolute -left-[1.95rem] top-6 h-3.5 w-3.5 rounded-full border-2 border-ivory bg-bronze sm:-left-[2.95rem]"
                      />
                      <PresidentCard tenure={tenure} />
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          )}
        </Container>
      </Section>
    </>
  );
}
