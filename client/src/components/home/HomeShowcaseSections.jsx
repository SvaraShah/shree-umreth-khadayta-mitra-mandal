import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePublicSite } from '../../context/PublicSiteContext.jsx';
import {
  demoAnnouncements,
  demoEvents,
} from '../../data/content/demoShowcaseContent.js';
import {
  announcements as defaultAnnouncements,
  events as defaultEvents,
  galleryAlbums as defaultAlbums,
  galleryImages as defaultImages,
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

function SectionHeaderWithCta({
  eyebrow,
  title,
  description,
  ctaTo,
  ctaLabel,
  titleId,
  language,
  isGujarati,
}) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <SectionHeading
        eyebrow={eyebrow}
        title={title}
        description={description}
        lang={language}
        titleId={titleId}
      />
      <ButtonLink
        to={ctaTo}
        variant="ivoryOutline"
        size="sm"
        className={cn(
          'shrink-0 self-start rounded-sm sm:self-auto',
          isGujarati && 'font-gujarati-body tracking-normal'
        )}
      >
        {ctaLabel} &rarr;
      </ButtonLink>
    </div>
  );
}

function EditorialPreviewCard({
  item,
  cardVariant = 'default',
  image,
  requireImageFrame = false,
  placeholderLabel,
  badgeVariant,
  badgeLabel,
  dateLabel,
  ctaTo,
  ctaLabel,
  resolveField,
  language,
  isGujarati,
}) {
  const title = resolveField(item.title);
  const summary = resolveField(item.summary || item.description);
  const imageAlt = image?.alt ? resolveField(image.alt).text : title.text;

  return (
    <Card
      as="article"
      variant={cardVariant}
      padding="md"
      interactive
      className="flex flex-col justify-between gap-5 rounded-sm bg-ivory-surface heritage-card-shadow hover:border-burgundy/40"
    >
      <div className="space-y-3.5">
        {(image?.url || requireImageFrame) && (
          <ResponsiveImage
            src={image?.url}
            alt={imageAlt}
            aspect="landscape"
            placeholderLabel={placeholderLabel}
            lang={language}
          />
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Badge variant={badgeVariant} lang={language}>
            {badgeLabel}
          </Badge>
          {dateLabel && <span className="text-xs font-medium text-bronze">{dateLabel}</span>}
        </div>
        <h3
          lang={title.resolvedLang}
          className={cn(
            'font-heading text-xl font-semibold text-charcoal',
            title.resolvedLang === 'gu' && 'font-gujarati-heading'
          )}
        >
          {title.text}
        </h3>
        <p
          lang={summary.resolvedLang}
          className={cn(
            'text-sm leading-relaxed text-charcoal/80',
            summary.resolvedLang === 'gu' && 'font-gujarati-body'
          )}
        >
          {summary.text}
        </p>
      </div>

      <ButtonLink
        to={ctaTo}
        variant="outline"
        size="sm"
        className={cn(
          'self-start rounded-sm hover:border-burgundy hover:text-burgundy',
          isGujarati && 'font-gujarati-body tracking-normal'
        )}
      >
        {ctaLabel} &rarr;
      </ButtonLink>
    </Card>
  );
}

/**
 * Events preview prioritizing verified published CMS events over clearly badged illustrative demos.
 */
export function HomeEventsPreviewSection({ events: propEvents }) {
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const {
    events: publicEvents,
    moduleStates,
    allowDemoFallback,
    reloadPublicSite,
  } = usePublicSite();
  const isManagedByContext = propEvents === undefined;
  const showLoading = isManagedByContext && moduleStates.events === 'loading';
  const showError = isManagedByContext && moduleStates.events === 'error';
  const events = propEvents !== undefined ? propEvents : publicEvents || defaultEvents;

  const upcomingEvents = getUpcomingPublishedEvents(events);
  const pastEvents = getPastPublishedEvents(events);
  const realEvents = [...upcomingEvents, ...pastEvents];
  const showingDemo =
    !showLoading &&
    !showError &&
    realEvents.length === 0 &&
    isManagedByContext &&
    allowDemoFallback &&
    demoEvents.length > 0;
  const displayEvents = (
    realEvents.length > 0 ? realEvents : showingDemo ? demoEvents : []
  ).slice(0, 2);

  return (
    <Section variant="sandstone" spacing="lg" bordered>
      <Container>
        <SectionHeaderWithCta
          eyebrow={t('home.eventsSection.eyebrow')}
          title={t('home.eventsSection.title')}
          description={t('home.eventsSection.description')}
          ctaTo={toLocalizedPath('/events')}
          ctaLabel={t('home.eventsSection.viewAll')}
          titleId="home-events-heading"
          language={language}
          isGujarati={isGujarati}
        />

        {showingDemo && (
          <p
            lang={language}
            className={cn(
              'mt-5 border-l-2 border-bronze bg-ivory/80 px-4 py-2.5 text-xs text-charcoal/80',
              isGujarati && 'font-gujarati-body'
            )}
          >
            {t('home.eventsSection.demoNote')}
          </p>
        )}

        {showLoading ? (
          <div className="mt-8">
            <StatusState
              variant="loading"
              title={t('common.loadingSection')}
              lang={language}
              className="rounded-sm"
            />
          </div>
        ) : showError ? (
          <div className="mt-8">
            <StatusState
              variant="error"
              title={t('common.moduleErrorTitle')}
              message={t('common.moduleErrorMessage')}
              actionLabel={t('common.retry')}
              onAction={reloadPublicSite}
              lang={language}
              className="rounded-sm"
            />
          </div>
        ) : displayEvents.length === 0 ? (
          <div className="mt-8">
            <StatusState
              variant="empty"
              title={t('home.eventsSection.title')}
              message={t('home.eventsSection.empty')}
              lang={language}
              className="rounded-sm"
            />
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            {displayEvents.map((item) => {
              const isUpcoming = upcomingEvents.some(
                (up) => (up._id || up.slug) === (item._id || item.slug)
              );

              return (
                <EditorialPreviewCard
                  key={item._id || item.slug}
                  item={item}
                  image={item.coverImage}
                  requireImageFrame
                  placeholderLabel={t('common.photoRequired')}
                  badgeVariant={item.isDemo ? 'outline' : 'burgundy'}
                  badgeLabel={
                    item.isDemo
                      ? t('common.demoBadge')
                      : isUpcoming
                        ? t('events.statusUpcoming')
                        : t('events.statusPast')
                  }
                  dateLabel={
                    item.isDemo
                      ? resolveField(item.displayDateLabel).text
                      : formatDisplayDate(item.eventDate, language)
                  }
                  ctaTo={toLocalizedPath(`/events/${item.slug}`)}
                  ctaLabel={t('common.viewDetails')}
                  resolveField={resolveField}
                  language={language}
                  isGujarati={isGujarati}
                />
              );
            })}
          </div>
        )}
      </Container>
    </Section>
  );
}

/**
 * News & Announcements preview prioritizing published CMS notices over clearly badged demo circulars.
 */
export function HomeAnnouncementsPreviewSection({
  announcements: propAnnouncements,
}) {
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const {
    announcements: publicAnnouncements,
    moduleStates,
    allowDemoFallback,
    reloadPublicSite,
  } = usePublicSite();
  const isManagedByContext = propAnnouncements === undefined;
  const showLoading =
    isManagedByContext && moduleStates.announcements === 'loading';
  const showError =
    isManagedByContext && moduleStates.announcements === 'error';
  const announcements =
    propAnnouncements !== undefined
      ? propAnnouncements
      : publicAnnouncements || defaultAnnouncements;

  const realAnnouncements = announcements
    .filter((item) => item && item.status === 'published')
    .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));
  const showingDemo =
    !showLoading &&
    !showError &&
    realAnnouncements.length === 0 &&
    isManagedByContext &&
    allowDemoFallback &&
    demoAnnouncements.length > 0;
  const displayItems = (
    realAnnouncements.length > 0
      ? realAnnouncements
      : showingDemo
        ? demoAnnouncements
        : []
  ).slice(0, 2);

  return (
    <Section variant="ivory" spacing="lg">
      <Container>
        <SectionHeaderWithCta
          eyebrow={t('home.announcementsSection.eyebrow')}
          title={t('home.announcementsSection.title')}
          description={t('home.announcementsSection.description')}
          ctaTo={toLocalizedPath('/announcements')}
          ctaLabel={t('home.announcementsSection.viewAll')}
          titleId="home-announcements-heading"
          language={language}
          isGujarati={isGujarati}
        />

        {showingDemo && (
          <p
            lang={language}
            className={cn(
              'mt-5 border-l-2 border-bronze bg-sandstone/35 px-4 py-2.5 text-xs text-charcoal/80',
              isGujarati && 'font-gujarati-body'
            )}
          >
            {t('home.announcementsSection.demoNote')}
          </p>
        )}

        {showLoading ? (
          <div className="mt-8">
            <StatusState
              variant="loading"
              title={t('common.loadingSection')}
              lang={language}
              className="rounded-sm"
            />
          </div>
        ) : showError ? (
          <div className="mt-8">
            <StatusState
              variant="error"
              title={t('common.moduleErrorTitle')}
              message={t('common.moduleErrorMessage')}
              actionLabel={t('common.retry')}
              onAction={reloadPublicSite}
              lang={language}
              className="rounded-sm"
            />
          </div>
        ) : displayItems.length === 0 ? (
          <div className="mt-8">
            <StatusState
              variant="empty"
              title={t('home.announcementsSection.title')}
              message={t('home.announcementsSection.empty')}
              lang={language}
              className="rounded-sm"
            />
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            {displayItems.map((item) => (
              <EditorialPreviewCard
                key={item._id || item.slug}
                item={item}
                cardVariant="sandstone"
                image={item.featuredImage}
                placeholderLabel={t('common.photoRequired')}
                badgeVariant={item.isDemo ? 'outline' : 'burgundy'}
                badgeLabel={item.isDemo ? t('common.demoBadge') : t('nav.announcements')}
                dateLabel={
                  item.isDemo
                    ? resolveField(item.displayDateLabel).text
                    : formatDisplayDate(item.publishedAt, language)
                }
                ctaTo={toLocalizedPath(`/announcements/${item.slug}`)}
                ctaLabel={t('common.readMore')}
                resolveField={resolveField}
                language={language}
                isGujarati={isGujarati}
              />
            ))}
          </div>
        )}
      </Container>
    </Section>
  );
}

/**
 * Gallery highlight showcasing real published album photography or a clean Coming Soon state
 * without fabricating stock gallery photos.
 */
export function HomeGalleryHighlightSection({
  albums: propAlbums,
  images: propImages,
}) {
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const { galleryData, moduleStates, reloadPublicSite } = usePublicSite();
  const isManagedByContext = propAlbums === undefined && propImages === undefined;
  const showLoading = isManagedByContext && moduleStates.gallery === 'loading';
  const showError = isManagedByContext && moduleStates.gallery === 'error';
  const albums =
    propAlbums !== undefined ? propAlbums : galleryData.albums || defaultAlbums;
  const images =
    propImages !== undefined ? propImages : galleryData.images || defaultImages;

  const publishedAlbums = albums.filter((album) => album && album.status === 'published');
  const publishedAlbumIds = new Set(publishedAlbums.map((album) => album._id));
  const publishedPhotos = images
    .filter((img) => img && img.url && publishedAlbumIds.has(img.albumId))
    .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0))
    .slice(0, 3);

  return (
    <Section variant="sandstone" spacing="lg" bordered>
      <Container>
        <SectionHeaderWithCta
          eyebrow={t('home.galleryHighlight.eyebrow')}
          title={t('home.galleryHighlight.title')}
          description={t('home.galleryHighlight.description')}
          ctaTo={toLocalizedPath('/gallery')}
          ctaLabel={t('home.galleryHighlight.viewGallery')}
          titleId="home-gallery-heading"
          language={language}
          isGujarati={isGujarati}
        />

        <div className="mt-8">
          {showLoading ? (
            <StatusState
              variant="loading"
              title={t('common.loadingSection')}
              lang={language}
              className="rounded-sm"
            />
          ) : showError ? (
            <StatusState
              variant="error"
              title={t('common.moduleErrorTitle')}
              message={t('common.moduleErrorMessage')}
              actionLabel={t('common.retry')}
              onAction={reloadPublicSite}
              lang={language}
              className="rounded-sm"
            />
          ) : publishedPhotos.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {publishedPhotos.map((photo) => {
                const caption = resolveField(photo.caption, '');
                const album = publishedAlbums.find((alb) => alb._id === photo.albumId);
                const albumTitle = album ? resolveField(album.title).text : '';

                return (
                  <Card
                    key={photo._id || photo.url}
                    variant="default"
                    padding="sm"
                    interactive
                    className="rounded-sm bg-ivory-surface heritage-card-shadow hover:border-burgundy/40"
                  >
                    <ResponsiveImage
                      src={photo.url}
                      alt={caption.text || albumTitle || t('home.galleryHighlight.title')}
                      aspect="landscape"
                      lang={language}
                    />
                    {(caption.text || albumTitle) && (
                      <p className="mt-2.5 px-1 text-xs font-medium text-charcoal/80">
                        {caption.text || albumTitle}
                      </p>
                    )}
                  </Card>
                );
              })}
            </div>
          ) : (
            <Card
              variant="default"
              padding="lg"
              className="grid grid-cols-1 gap-6 rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow md:grid-cols-12 md:items-center"
            >
              <div className="md:col-span-5">
                <div className="flex aspect-[16/10] flex-col items-center justify-center rounded-sm border border-bronze/25 bg-sandstone/40 p-6 text-center">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="mb-2.5 h-9 w-9 text-burgundy/75"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                  >
                    <rect x="3" y="5" width="18" height="14" rx="1.5" />
                    <circle cx="8.5" cy="10" r="1.5" />
                    <path d="M21 16l-5-4.5-4.5 4-3-2.5L3 17.5" />
                  </svg>
                  <Badge variant="outline" lang={language}>
                    {t('home.galleryHighlight.comingSoonBadge')}
                  </Badge>
                </div>
              </div>

              <div className="space-y-3 md:col-span-7">
                <Badge variant="burgundy" lang={language}>
                  {t('home.galleryHighlight.comingSoonBadge')}
                </Badge>
                <h3
                  className={cn(
                    'font-heading text-2xl font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('home.galleryHighlight.emptyTitle')}
                </h3>
                <p
                  className={cn(
                    'text-sm leading-relaxed text-charcoal/80 sm:text-base',
                    isGujarati && 'font-gujarati-body leading-loose'
                  )}
                >
                  {t('home.galleryHighlight.emptyDescription')}
                </p>
                <div className="pt-1">
                  <ButtonLink
                    to={toLocalizedPath('/gallery')}
                    variant="outline"
                    size="sm"
                    className={cn(
                      'rounded-sm hover:border-burgundy hover:text-burgundy',
                      isGujarati && 'font-gujarati-body tracking-normal'
                    )}
                  >
                    {t('home.galleryHighlight.viewGallery')} &rarr;
                  </ButtonLink>
                </div>
              </div>
            </Card>
          )}
        </div>
      </Container>
    </Section>
  );
}

/**
 * Heritage editorial Community Engagement CTA placed above the footer without glassmorphism.
 */
export function HomeEngagementCtaSection() {
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const { settings } = usePublicSite();
  const address = resolveField(settings.contact.address);
  const phone = resolveField(settings.contact.phone);
  const email = resolveField(settings.contact.email);

  return (
    <Section variant="ivory" spacing="md">
      <Container>
        <div className="rounded-sm border border-bronze/30 border-t-4 border-t-burgundy bg-ivory-surface p-6 heritage-card-shadow sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-8">
              <SectionHeading
                eyebrow={t('home.contactSummary.eyebrow')}
                title={t('home.contactSummary.title')}
                description={t('home.contactSummary.description')}
                lang={language}
                titleId="home-engagement-heading"
              />
              <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-bronze/20 pt-5 text-sm sm:grid-cols-3">
                <div>
                  <dt
                    className={cn(
                      'text-xs font-semibold text-burgundy',
                      isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                    )}
                  >
                    {t('home.contactSummary.addressLabel')}
                  </dt>
                  <dd
                    lang={address.resolvedLang}
                    className={cn(
                      'mt-1 text-charcoal/85',
                      address.resolvedLang === 'gu' && 'font-gujarati-body'
                    )}
                  >
                    {address.text}
                  </dd>
                </div>
                <div>
                  <dt
                    className={cn(
                      'text-xs font-semibold text-burgundy',
                      isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                    )}
                  >
                    {t('home.contactSummary.phoneLabel')}
                  </dt>
                  <dd
                    lang={phone.resolvedLang}
                    className={cn(
                      'mt-1 text-charcoal/85',
                      phone.resolvedLang === 'gu' && 'font-gujarati-body'
                    )}
                  >
                    {phone.text}
                  </dd>
                </div>
                <div>
                  <dt
                    className={cn(
                      'text-xs font-semibold text-burgundy',
                      isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                    )}
                  >
                    {t('home.contactSummary.emailLabel')}
                  </dt>
                  <dd
                    lang={email.resolvedLang}
                    className={cn(
                      'mt-1 text-charcoal/85',
                      email.resolvedLang === 'gu' && 'font-gujarati-body'
                    )}
                  >
                    {email.text}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex lg:col-span-4 lg:justify-end">
              <ButtonLink
                to={toLocalizedPath('/contact')}
                variant="burgundy"
                size="lg"
                className={cn(
                  'w-full rounded-sm sm:w-auto',
                  isGujarati && 'font-gujarati-body tracking-normal'
                )}
              >
                {t('home.contactSummary.cta')} &rarr;
              </ButtonLink>
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
}
