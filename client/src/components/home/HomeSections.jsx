import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  demoAnnouncements,
  demoEvents,
} from '../../data/content/demoShowcaseContent.js';
import {
  announcements,
  events,
  galleryAlbums,
  galleryImages,
  getPublishedCommitteeData,
  getPublishedPresidentsData,
  siteSettings,
} from '../../data/content/mandalContent.js';
import { cn } from '../../utils/cn.js';
import {
  formatDisplayDate,
  getPastPublishedEvents,
  getUpcomingPublishedEvents,
} from '../../utils/eventsAdapter.js';
import { ResponsiveImage } from '../common/ResponsiveImage.jsx';
import { Badge } from '../ui/Badge.jsx';
import { ButtonLink } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';
import { Container } from '../ui/Container.jsx';
import { Section } from '../ui/Section.jsx';
import { SectionHeading } from '../ui/SectionHeading.jsx';
import { StatusState } from '../ui/StatusState.jsx';

function PillarIcon({ id }) {
  const iconPaths = {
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
      {iconPaths[id] || iconPaths.unity}
    </svg>
  );
}

export function HomeWelcomeSection() {
  const { language, isGujarati, t, toLocalizedPath } = useLanguage();
  const pillars = t('home.welcome.pillars');

  return (
    <Section variant="ivory" spacing="lg" className="pb-10 sm:pb-12 lg:pb-14">
      <Container>
        <SectionHeading
          eyebrow={t('home.welcome.eyebrow')}
          title={t('home.welcome.title')}
          description={t('home.welcome.description')}
          align="center"
          lang={language}
          titleId="home-welcome-heading"
        />

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {Array.isArray(pillars) &&
            pillars.map((pillar) => (
              <Card
                key={pillar.id}
                variant="sandstone"
                padding="md"
                interactive
                className="flex flex-col items-center text-center"
              >
                <div className="mb-3 flex h-12 w-12 items-center justify-center border border-bronze/30 bg-ivory">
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
                <p className="mt-2 text-sm leading-relaxed text-charcoal/80">
                  {pillar.description}
                </p>
              </Card>
            ))}
        </div>

        <div className="mt-8 text-center">
          <ButtonLink to={toLocalizedPath('/about')} variant="outline" size="md">
            {t('home.welcome.learnMore')} &rarr;
          </ButtonLink>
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
              className="mx-auto max-h-40 w-full max-w-5xl object-contain mix-blend-multiply opacity-80"
            />
          </div>
        )}
      </Container>
    </Section>
  );
}

export function HomeHighlightsSection() {
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();

  const upcomingEvents = getUpcomingPublishedEvents(events);
  const recentEvents = getPastPublishedEvents(events);
  const realEvent = upcomingEvents[0] || recentEvents[0] || null;
  const featuredEvent = realEvent || demoEvents[0] || null;

  const publishedAnnouncements = announcements
    .filter((item) => item && item.status === 'published')
    .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
  const realAnnouncement = publishedAnnouncements[0] || null;
  const featuredAnnouncement = realAnnouncement || demoAnnouncements[0] || null;

  const publishedAlbums = galleryAlbums.filter((album) => album && album.status === 'published');
  const featuredAlbum = publishedAlbums[0] || null;
  const featuredPhoto = featuredAlbum
    ? galleryImages.find((img) => img.albumId === featuredAlbum._id)
    : null;

  return (
    <Section variant="sandstone" spacing="lg" bordered>
      <Container>
        <SectionHeading
          eyebrow={t('home.highlights.eyebrow')}
          title={t('home.highlights.title')}
          description={t('home.highlights.description')}
          align="center"
          lang={language}
          titleId="home-highlights-heading"
        />

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Events Preview Card (real CMS event if available, else clearly marked demo preview) */}
          <Card variant="default" padding="md" interactive className="flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3
                  className={cn(
                    'text-xl font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('home.highlights.eventsCardTitle')}
                </h3>
                <Badge variant={featuredEvent?.isDemo ? 'outline' : 'accent'}>
                  {featuredEvent?.isDemo ? t('common.demoBadge') : t('nav.events')}
                </Badge>
              </div>

              {featuredEvent ? (
                <div className="space-y-3">
                  <ResponsiveImage
                    src={featuredEvent.coverImage?.url}
                    alt={
                      featuredEvent.coverImage?.alt
                        ? resolveField(featuredEvent.coverImage.alt).text
                        : resolveField(featuredEvent.title).text
                    }
                    placeholderLabel={t('common.photoRequired')}
                    lang={language}
                  />
                  <p className="text-xs font-medium text-bronze">
                    {featuredEvent.isDemo
                      ? resolveField(featuredEvent.displayDateLabel).text
                      : formatDisplayDate(featuredEvent.eventDate, language)}
                  </p>
                  <p className="font-heading text-lg font-semibold text-charcoal">
                    {resolveField(featuredEvent.title).text}
                  </p>
                  <p className="text-sm text-charcoal/80">
                    {resolveField(featuredEvent.summary || featuredEvent.description).text}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-charcoal/80">{t('home.highlights.eventsEmpty')}</p>
              )}
            </div>

            <ButtonLink
              to={
                featuredEvent
                  ? toLocalizedPath(`/events/${featuredEvent.slug}`)
                  : toLocalizedPath('/events')
              }
              variant="outline"
              size="sm"
            >
              {featuredEvent ? t('common.viewDetails') : t('home.highlights.eventsCta')} &rarr;
            </ButtonLink>
          </Card>

          {/* News & Announcements Preview Card */}
          <Card variant="default" padding="md" interactive className="flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3
                  className={cn(
                    'text-xl font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('home.highlights.announcementsCardTitle')}
                </h3>
                <Badge variant="outline">
                  {featuredAnnouncement?.isDemo ? t('common.demoBadge') : t('nav.announcements')}
                </Badge>
              </div>

              {featuredAnnouncement ? (
                <div className="space-y-3">
                  {featuredAnnouncement.featuredImage?.url && (
                    <ResponsiveImage
                      src={featuredAnnouncement.featuredImage.url}
                      alt={
                        featuredAnnouncement.featuredImage.alt
                          ? resolveField(featuredAnnouncement.featuredImage.alt).text
                          : resolveField(featuredAnnouncement.title).text
                      }
                      lang={language}
                    />
                  )}
                  <p className="text-xs font-medium text-bronze">
                    {featuredAnnouncement.isDemo
                      ? resolveField(featuredAnnouncement.displayDateLabel).text
                      : formatDisplayDate(featuredAnnouncement.publishedAt, language)}
                  </p>
                  <p className="font-heading text-lg font-semibold text-charcoal">
                    {resolveField(featuredAnnouncement.title).text}
                  </p>
                  <p className="text-sm leading-relaxed text-charcoal/80">
                    {resolveField(
                      featuredAnnouncement.summary || featuredAnnouncement.description
                    ).text}
                  </p>
                </div>
              ) : (
                <div className="border border-bronze/20 bg-sandstone/25 p-5">
                  <p className="text-sm leading-relaxed text-charcoal/80">
                    {t('home.highlights.announcementsEmpty')}
                  </p>
                </div>
              )}
            </div>

            <ButtonLink
              to={
                featuredAnnouncement
                  ? toLocalizedPath(`/announcements/${featuredAnnouncement.slug}`)
                  : toLocalizedPath('/announcements')
              }
              variant="outline"
              size="sm"
            >
              {featuredAnnouncement
                ? t('common.readMore')
                : t('home.highlights.announcementsCta')}{' '}
              &rarr;
            </ButtonLink>
          </Card>

          {/* Gallery Preview Card — Intentionally kept free of fabricated gallery photos */}
          <Card variant="default" padding="md" interactive className="flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3
                  className={cn(
                    'text-xl font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('home.highlights.galleryCardTitle')}
                </h3>
                <Badge variant="default">{t('nav.gallery')}</Badge>
              </div>

              {featuredPhoto?.url ? (
                <ResponsiveImage
                  src={featuredPhoto.url}
                  alt={
                    featuredAlbum
                      ? resolveField(featuredAlbum.title).text
                      : t('home.highlights.galleryCardTitle')
                  }
                  lang={language}
                />
              ) : (
                <div className="flex aspect-[16/10] flex-col items-center justify-center border border-bronze/25 bg-sandstone/40 p-6 text-center">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="mb-2.5 h-8 w-8 text-bronze"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                  >
                    <rect x="3" y="5" width="18" height="14" rx="1" />
                    <circle cx="8.5" cy="10" r="1.5" />
                    <path d="M21 16l-5-4.5-4.5 4-3-2.5L3 17.5" />
                  </svg>
                  <p className="text-xs font-medium text-charcoal/80">
                    {t('gallery.emptyTitle')}
                  </p>
                </div>
              )}

              <p className="text-sm leading-relaxed text-charcoal/80">
                {featuredAlbum
                  ? resolveField(featuredAlbum.title).text
                  : t('gallery.emptyMessage')}
              </p>
            </div>

            <ButtonLink to={toLocalizedPath('/gallery')} variant="outline" size="sm">
              {t('home.highlights.galleryCta')} &rarr;
            </ButtonLink>
          </Card>
        </div>
      </Container>
    </Section>
  );
}

export function HomeLeadershipSection() {
  const { language, t, resolveField, toLocalizedPath } = useLanguage();
  const { currentPresident, timeline } = getPublishedPresidentsData();
  const { members } = getPublishedCommitteeData();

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
            <ButtonLink to={toLocalizedPath('/presidents')} variant="primary" size="sm">
              {t('home.leadership.viewAllPresidents')}
            </ButtonLink>
            <ButtonLink to={toLocalizedPath('/committee')} variant="outline" size="sm">
              {t('home.leadership.viewCommittee')}
            </ButtonLink>
          </div>
        </div>

        <div className="mt-8">
          {currentPresident ? (
            <Card variant="sandstone" padding="lg" className="grid grid-cols-1 gap-6 md:grid-cols-3 md:items-center">
              <ResponsiveImage
                src={currentPresident.person?.photo?.url}
                alt={resolveField(currentPresident.person?.name).text}
                aspect="portrait"
                placeholderLabel={t('common.photoRequired')}
                lang={language}
              />
              <div className="space-y-3 md:col-span-2">
                <Badge variant="solid">{t('home.leadership.currentPresidentLabel')}</Badge>
                <h3 className="text-2xl font-semibold text-charcoal">
                  {resolveField(currentPresident.person?.name).text}
                </h3>
                <p className="text-sm font-medium text-bronze">
                  {currentPresident.fromYear} &ndash; {t('presidents.presentLabel')}
                </p>
                <p className="text-sm leading-relaxed text-charcoal/85">
                  {resolveField(currentPresident.person?.biography).text}
                </p>
              </div>
            </Card>
          ) : (
            <StatusState
              variant="empty"
              title={t('presidents.emptyTitle')}
              message={t('home.leadership.presidentsEmpty')}
              lang={language}
            >
              <p className="text-xs text-charcoal/70">
                {t('presidents.timelineTitle')}: {timeline.length} &middot; {t('nav.committee')}: {members.length}
              </p>
            </StatusState>
          )}
        </div>
      </Container>
    </Section>
  );
}

export function HomeContactSummarySection() {
  const { language, t, resolveField, toLocalizedPath } = useLanguage();
  const address = resolveField(siteSettings.contact.address);
  const phone = resolveField(siteSettings.contact.phone);
  const email = resolveField(siteSettings.contact.email);

  return (
    <Section variant="sandstone" spacing="md" bordered>
      <Container>
        <div className="glass-panel p-6 sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 lg:items-center">
            <div className="lg:col-span-2">
              <SectionHeading
                eyebrow={t('home.contactSummary.eyebrow')}
                title={t('home.contactSummary.title')}
                description={t('home.contactSummary.description')}
                lang={language}
              />
              <dl className="mt-6 grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-bronze">
                    {t('home.contactSummary.addressLabel')}
                  </dt>
                  <dd className="mt-1 text-charcoal/85">{address.text}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-bronze">
                    {t('home.contactSummary.phoneLabel')}
                  </dt>
                  <dd className="mt-1 text-charcoal/85">{phone.text}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-bronze">
                    {t('home.contactSummary.emailLabel')}
                  </dt>
                  <dd className="mt-1 text-charcoal/85">{email.text}</dd>
                </div>
              </dl>
            </div>

            <div className="flex lg:justify-end">
              <ButtonLink to={toLocalizedPath('/contact')} variant="primary" size="md">
                {t('home.contactSummary.cta')} &rarr;
              </ButtonLink>
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
}
