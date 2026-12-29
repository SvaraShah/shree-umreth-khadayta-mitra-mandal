import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  aboutPageContent,
  committeeMemberships as defaultCommitteeMemberships,
  currentCommitteeTerm as defaultCommitteeTerm,
  getPublishedCommitteeData,
  getPublishedPresidentsData,
  persons as defaultPersons,
  presidentTenures as defaultTenures,
  siteSettings,
} from '../../data/content/mandalContent.js';
import { cn } from '../../utils/cn.js';
import { ResponsiveImage } from '../common/ResponsiveImage.jsx';
import { Badge } from '../ui/Badge.jsx';
import { ButtonLink } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';
import { Container } from '../ui/Container.jsx';
import { Section } from '../ui/Section.jsx';
import { SectionHeading } from '../ui/SectionHeading.jsx';
import { StatusState } from '../ui/StatusState.jsx';

const PILLAR_ICON_PATHS = {
  unity: (
    <path d="M12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-6 7v-1a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v1M4 11a2.5 2.5 0 1 0 0-5M20 11a2.5 2.5 0 1 0 0-5" />
  ),
  heritage: (
    <path d="M4 20h16M6 20v-7a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v7M9 10V7l3-3 3 3v3" />
  ),
  welfare: (
    <path d="M12 20s-7-4.35-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.65-7 10-7 10Z" />
  ),
  youth: (
    <path d="M12 4 3 8.5 12 13l9-4.5L12 4Zm-6 7v5c0 1.66 2.69 3 6 3s6-1.34 6-3v-5" />
  ),
};

function PillarIcon({ id }) {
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
      {PILLAR_ICON_PATHS[id] || PILLAR_ICON_PATHS.unity}
    </svg>
  );
}

/**
 * Two-column editorial Community Introduction pairing verified Mandal purpose text
 * with temporary heritage architectural imagery.
 */
export function HomeCommunityIntroSection() {
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const introduction = resolveField(aboutPageContent.introduction);

  return (
    <Section variant="ivory" spacing="lg" className="pt-12 sm:pt-16 lg:pt-18">
      <Container>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="space-y-5 lg:col-span-7">
            <div>
              <SectionHeading
                eyebrow={t('home.intro.eyebrow')}
                title={t('home.intro.title')}
                lang={language}
                titleId="home-intro-heading"
              />
              <div aria-hidden="true" className="mt-3 h-0.5 w-14 bg-burgundy" />
            </div>

            <p
              lang={introduction.resolvedLang}
              className={cn(
                'text-base leading-relaxed text-charcoal/90 sm:text-lg',
                introduction.resolvedLang === 'gu' && 'font-gujarati-body leading-loose'
              )}
            >
              {introduction.text}
            </p>

            <p
              className={cn(
                'text-sm leading-relaxed text-charcoal/80 sm:text-base',
                isGujarati && 'font-gujarati-body leading-loose'
              )}
            >
              {t('home.intro.supportingParagraph')}
            </p>

            <div className="pt-1">
              <ButtonLink
                to={toLocalizedPath('/about')}
                variant="burgundy"
                size="md"
                className={cn(
                  'rounded-sm',
                  isGujarati && 'font-gujarati-body tracking-normal'
                )}
              >
                {t('home.intro.cta')} &rarr;
              </ButtonLink>
            </div>
          </div>

          <div className="lg:col-span-5">
            <figure className="overflow-hidden rounded-sm border border-bronze/25 bg-ivory-surface p-2 heritage-card-shadow">
              <ResponsiveImage
                src={siteSettings.aboutImageUrl}
                alt={t('home.intro.imageAlt')}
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
  );
}

/**
 * Community Values & Purpose grid showcasing four bilingual guiding pillars.
 */
export function HomeValuesSection() {
  const { language, isGujarati, t } = useLanguage();
  const pillars = t('home.welcome.pillars');

  return (
    <Section variant="sandstone" spacing="lg" bordered className="pb-12 sm:pb-14">
      <Container>
        <SectionHeading
          eyebrow={t('home.welcome.eyebrow')}
          title={t('home.welcome.title')}
          description={t('home.welcome.description')}
          align="center"
          lang={language}
          titleId="home-values-heading"
        />

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {Array.isArray(pillars) &&
            pillars.map((pillar) => (
              <Card
                key={pillar.id}
                variant="default"
                padding="md"
                interactive
                className="flex flex-col items-center rounded-sm border-bronze/25 bg-ivory-surface text-center heritage-card-shadow hover:border-burgundy/40"
              >
                <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-sm border border-bronze/30 bg-ivory">
                  <PillarIcon id={pillar.id} />
                </div>
                <h3
                  className={cn(
                    'text-lg font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {pillar.title}
                </h3>
                <p
                  className={cn(
                    'mt-2 text-sm leading-relaxed text-charcoal/80',
                    isGujarati && 'font-gujarati-body leading-relaxed'
                  )}
                >
                  {pillar.description}
                </p>
              </Card>
            ))}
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
  );
}

/**
 * Genuine presidential and committee preview driven strictly by verified CMS records.
 */
export function HomeLeadershipSection({
  persons = defaultPersons,
  tenures = defaultTenures,
  memberships = defaultCommitteeMemberships,
  term = defaultCommitteeTerm,
}) {
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const { currentPresident, timeline } = getPublishedPresidentsData(persons, tenures);
  const { members } = getPublishedCommitteeData(persons, memberships, term);
  const spotlightTenure = currentPresident || timeline[0] || null;

  return (
    <Section variant="ivory" spacing="lg">
      <Container>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            eyebrow={t('home.leadership.eyebrow')}
            title={t('home.leadership.title')}
            description={t('home.leadership.description')}
            lang={language}
            titleId="home-leadership-heading"
          />
          <div className="flex flex-wrap gap-3">
            <ButtonLink
              to={toLocalizedPath('/presidents')}
              variant="burgundy"
              size="sm"
              className={cn('rounded-sm', isGujarati && 'font-gujarati-body tracking-normal')}
            >
              {t('home.leadership.viewAllPresidents')}
            </ButtonLink>
            <ButtonLink
              to={toLocalizedPath('/committee')}
              variant="ivoryOutline"
              size="sm"
              className={cn('rounded-sm', isGujarati && 'font-gujarati-body tracking-normal')}
            >
              {t('home.leadership.viewCommittee')}
            </ButtonLink>
          </div>
        </div>

        <div className="mt-8">
          {spotlightTenure ? (
            <Card
              variant="sandstone"
              padding="lg"
              className="grid grid-cols-1 gap-6 rounded-sm border-bronze/30 heritage-card-shadow md:grid-cols-3 md:items-center"
            >
              <ResponsiveImage
                src={spotlightTenure.person?.photo?.url}
                alt={resolveField(spotlightTenure.person?.name).text}
                aspect="portrait"
                placeholderLabel={t('common.photoRequired')}
                lang={language}
              />
              <div className="space-y-3 md:col-span-2">
                <Badge variant={spotlightTenure.isCurrent ? 'burgundy' : 'accent'} lang={language}>
                  {spotlightTenure.isCurrent
                    ? t('home.leadership.currentPresidentLabel')
                    : `${spotlightTenure.fromYear} – ${spotlightTenure.toYear}`}
                </Badge>
                <h3
                  className={cn(
                    'text-2xl font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {resolveField(spotlightTenure.person?.name).text}
                </h3>
                <p className="text-sm font-medium text-burgundy">
                  {spotlightTenure.fromYear} &ndash;{' '}
                  {spotlightTenure.isCurrent
                    ? t('presidents.presentLabel')
                    : spotlightTenure.toYear}
                </p>
                {resolveField(spotlightTenure.person?.biography, '').text && (
                  <p className="text-sm leading-relaxed text-charcoal/85">
                    {resolveField(spotlightTenure.person?.biography, '').text}
                  </p>
                )}
              </div>
            </Card>
          ) : (
            <StatusState
              variant="empty"
              title={t('presidents.emptyTitle')}
              message={t('home.leadership.presidentsEmpty')}
              lang={language}
              className="rounded-sm"
            >
              <p className="text-xs text-charcoal/70">
                {t('presidents.timelineTitle')}: {timeline.length} &middot; {t('nav.committee')}:{' '}
                {members.length}
              </p>
            </StatusState>
          )}
        </div>
      </Container>
    </Section>
  );
}
