import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { PageBanner } from '../../components/common/PageBanner.jsx';
import { ResponsiveImage } from '../../components/common/ResponsiveImage.jsx';
import { SeoHead } from '../../components/common/SeoHead.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { ButtonLink } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Container } from '../../components/ui/Container.jsx';
import { Section } from '../../components/ui/Section.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePublicSite } from '../../context/PublicSiteContext.jsx';
import { demoEvents } from '../../data/content/demoShowcaseContent.js';
import {
  events as defaultEvents,
  galleryAlbums as defaultGalleryAlbums,
  galleryImages as defaultGalleryImages,
} from '../../data/content/mandalContent.js';
import { fetchPublicEventBySlug } from '../../services/communityContentService.js';
import { isRequestCanceled } from '../../services/dashboardService.js';
import {
  findPublishedAlbumForEvent,
  formatDisplayDate,
  parseEventDate,
} from '../../utils/eventsAdapter.js';
import { cn } from '../../utils/cn.js';

export default function EventDetailPage({
  events: eventsProp,
  galleryAlbums: galleryAlbumsProp,
  galleryImages: galleryImagesProp,
}) {
  const { slug } = useParams();
  const normalizedSlug = String(slug || '').trim().toLowerCase();
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const {
    settings,
    events: publicEvents,
    galleryData,
    moduleStates,
    allowDemoFallback,
    reloadPublicSite,
  } = usePublicSite();

  const isManagedByContext = eventsProp === undefined;
  const events =
    eventsProp !== undefined
      ? eventsProp
      : publicEvents.length > 0
        ? publicEvents
        : defaultEvents;
  const galleryAlbums =
    galleryAlbumsProp !== undefined
      ? galleryAlbumsProp
      : galleryData.albums.length > 0
        ? galleryData.albums
        : defaultGalleryAlbums;
  const galleryImages =
    galleryImagesProp !== undefined
      ? galleryImagesProp
      : galleryData.images.length > 0
        ? galleryData.images
        : defaultGalleryImages;

  const contextEvent =
    events.find(
      (item) =>
        item && item.status === 'published' && item.slug === normalizedSlug
    ) || null;

  const [fetchedEvent, setFetchedEvent] = useState(null);
  const [detailState, setDetailState] = useState('idle');
  const [retryCounter, setRetryCounter] = useState(0);

  const loadSlugDetail = useCallback(
    async (signal) => {
      if (!normalizedSlug) {
        setFetchedEvent(null);
        setDetailState('not_found');
        return;
      }

      setDetailState('loading');
      try {
        const res = await fetchPublicEventBySlug(normalizedSlug, { signal });
        if (signal?.aborted) return;
        const found = res?.data?.event || null;
        if (found && found.status === 'published') {
          setFetchedEvent(found);
          setDetailState('success');
        } else {
          setFetchedEvent(null);
          setDetailState('not_found');
        }
      } catch (error) {
        if (isRequestCanceled(error) || signal?.aborted) return;
        setFetchedEvent(null);
        if (error?.status === 404 || error?.status === 400) {
          setDetailState('not_found');
        } else {
          setDetailState('error');
        }
      }
    },
    [normalizedSlug]
  );

  useEffect(() => {
    if (!isManagedByContext || contextEvent) {
      setFetchedEvent(null);
      setDetailState('idle');
      return undefined;
    }

    if (moduleStates.events === 'loading') {
      return undefined;
    }

    const controller = new AbortController();
    loadSlugDetail(controller.signal);
    return () => controller.abort();
  }, [
    contextEvent,
    isManagedByContext,
    loadSlugDetail,
    moduleStates.events,
    retryCounter,
  ]);

  const isWaitingForContext =
    isManagedByContext && !contextEvent && moduleStates.events === 'loading';
  const showLoading = isWaitingForContext || detailState === 'loading';
  const demoEvent =
    !showLoading &&
    allowDemoFallback &&
    events.length === 0 &&
    !contextEvent &&
    !fetchedEvent &&
    detailState !== 'error'
      ? demoEvents.find((item) => item.slug === normalizedSlug) || null
      : null;

  const event = contextEvent || fetchedEvent || demoEvent || null;
  const showError = !event && !showLoading && detailState === 'error';

  const handleRetry = () => {
    reloadPublicSite();
    setRetryCounter((prev) => prev + 1);
  };

  if (showLoading) {
    return (
      <>
        <SeoHead
          title={t('events.title')}
          description={t('events.subtitle')}
          ogImageUrl={settings.bannerImages.diyas?.url || undefined}
        />
        <PageBanner
          title={t('events.title')}
          backgroundImage={settings.bannerImages.diyas?.url}
          lang={language}
          breadcrumbs={[
            { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
            { label: t('events.title'), to: toLocalizedPath('/events') },
          ]}
        />
        <Section variant="ivory" spacing="lg">
          <Container size="narrow">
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

  if (showError) {
    return (
      <>
        <SeoHead
          title={t('events.title')}
          description={t('events.subtitle')}
          ogImageUrl={settings.bannerImages.diyas?.url || undefined}
        />
        <PageBanner
          title={t('events.title')}
          backgroundImage={settings.bannerImages.diyas?.url}
          lang={language}
          breadcrumbs={[
            { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
            { label: t('events.title'), to: toLocalizedPath('/events') },
          ]}
        />
        <Section variant="ivory" spacing="lg">
          <Container size="narrow" className="space-y-6">
            <StatusState
              variant="error"
              title={t('common.moduleErrorTitle')}
              message={t('common.moduleErrorMessage')}
              actionLabel={t('common.retry')}
              onAction={handleRetry}
              lang={language}
              className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
            />
            <ButtonLink to={toLocalizedPath('/events')} variant="outline" size="sm">
              &larr; {t('events.backToEvents')}
            </ButtonLink>
          </Container>
        </Section>
      </>
    );
  }

  if (!event) {
    return (
      <>
        <SeoHead
          title={t('events.detailNotFoundTitle')}
          description={t('events.detailNotFoundMessage')}
          ogImageUrl={settings.bannerImages.diyas?.url || undefined}
        />
        <PageBanner
          title={t('events.title')}
          backgroundImage={settings.bannerImages.diyas?.url}
          lang={language}
          breadcrumbs={[
            { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
            { label: t('events.title'), to: toLocalizedPath('/events') },
          ]}
        />
        <Section variant="ivory" spacing="lg">
          <Container size="narrow" className="space-y-6">
            <StatusState
              variant="empty"
              title={t('events.detailNotFoundTitle')}
              message={t('events.detailNotFoundMessage')}
              lang={language}
            />
            <ButtonLink to={toLocalizedPath('/events')} variant="outline" size="sm">
              &larr; {t('events.backToEvents')}
            </ButtonLink>
          </Container>
        </Section>
      </>
    );
  }

  const title = resolveField(event.title);
  const venue = resolveField(event.venue);
  const summary = resolveField(event.summary || event.description, '');
  const description = resolveField(event.description);
  const timeText = resolveField(event.timeText, '');
  const altText = event.coverImage?.alt
    ? resolveField(event.coverImage.alt).text
    : title.text;

  const eventDate = parseEventDate(event.eventDate);
  const isUpcoming = eventDate
    ? eventDate >= new Date(new Date().setHours(0, 0, 0, 0))
    : false;
  const dateDisplay = event.isDemo
    ? resolveField(event.displayDateLabel).text
    : formatDisplayDate(event.eventDate, language);

  const publishedAlbums = galleryAlbums.filter(
    (album) => album && album.status === 'published'
  );
  const publishedAlbumIds = new Set(
    publishedAlbums.map((album) => album._id || album.id)
  );
  const linkedAlbum = findPublishedAlbumForEvent(event, publishedAlbums);
  const linkedAlbumId = linkedAlbum?._id || linkedAlbum?.id || null;

  const relatedPhotos =
    linkedAlbumId && publishedAlbumIds.has(linkedAlbumId)
      ? galleryImages
          .filter(
            (img) =>
              img &&
              img.albumId === linkedAlbumId &&
              publishedAlbumIds.has(img.albumId)
          )
          .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0))
      : [];

  return (
    <>
      <SeoHead
        title={title.text}
        description={summary.text || t('events.subtitle')}
        ogImageUrl={
          event.coverImage?.url ||
          settings.bannerImages.diyas?.url ||
          undefined
        }
      />
      <PageBanner
        title={title.text}
        backgroundImage={event.coverImage?.url || settings.bannerImages.diyas?.url}
        lang={title.resolvedLang}
        breadcrumbs={[
          { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
          { label: t('events.title'), to: toLocalizedPath('/events') },
          { label: title.text },
        ]}
      />

      <Section variant="ivory" spacing="lg">
        <Container size="narrow" className="space-y-8">
          {event.isDemo && (
            <StatusState
              variant="info"
              title={t('common.demoBadge')}
              message={t('events.demoBannerNotice')}
              lang={language}
              className="rounded-sm bg-ivory-surface heritage-card-shadow"
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {event.isDemo ? (
                <Badge variant="outline" lang={language}>
                  {t('common.demoBadge')}
                </Badge>
              ) : (
                <Badge variant={isUpcoming ? 'burgundy' : 'outline'} lang={language}>
                  {isUpcoming ? t('events.statusUpcoming') : t('events.statusPast')}
                </Badge>
              )}
              {dateDisplay && (
                <Badge variant="accent" lang={language}>
                  {dateDisplay}
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {linkedAlbumId && (
                <ButtonLink
                  to={toLocalizedPath(
                    `/gallery?album=${encodeURIComponent(linkedAlbumId)}`
                  )}
                  variant="ivoryOutline"
                  size="sm"
                  className={cn(
                    'rounded-sm',
                    isGujarati && 'font-gujarati-body tracking-normal'
                  )}
                >
                  {t('events.relatedAlbum')}
                </ButtonLink>
              )}
              <ButtonLink
                to={toLocalizedPath('/events')}
                variant="outline"
                size="sm"
                className={cn(
                  'rounded-sm hover:border-burgundy hover:text-burgundy focus-visible:outline-burgundy',
                  isGujarati && 'font-gujarati-body tracking-normal'
                )}
              >
                &larr; {t('events.backToEvents')}
              </ButtonLink>
            </div>
          </div>

          <ResponsiveImage
            src={event.coverImage?.url}
            alt={altText}
            aspect="landscape"
            priority
            placeholderLabel={t('common.photoRequired')}
            lang={language}
            className="rounded-sm"
          />

          <Card
            variant="default"
            padding="lg"
            className="space-y-4 rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
          >
            <dl className="grid grid-cols-1 gap-4 border-b border-bronze/20 pb-4 text-sm sm:grid-cols-3">
              <div>
                <dt
                  className={cn(
                    'text-xs font-semibold text-burgundy',
                    isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                  )}
                >
                  {t('events.dateLabel')}
                </dt>
                <dd
                  className={cn(
                    'mt-1 font-medium text-charcoal',
                    isGujarati && 'font-gujarati-body'
                  )}
                >
                  {dateDisplay}
                </dd>
              </div>
              {timeText.text && (
                <div>
                  <dt
                    className={cn(
                      'text-xs font-semibold text-burgundy',
                      isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                    )}
                  >
                    {t('events.timeLabel')}
                  </dt>
                  <dd
                    className={cn(
                      'mt-1 font-medium text-charcoal',
                      isGujarati && 'font-gujarati-body'
                    )}
                  >
                    {timeText.text}
                  </dd>
                </div>
              )}
              <div>
                <dt
                  className={cn(
                    'text-xs font-semibold text-burgundy',
                    isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                  )}
                >
                  {t('events.venueLabel')}
                </dt>
                <dd
                  className={cn(
                    'mt-1 font-medium text-charcoal',
                    venue.resolvedLang === 'gu' && 'font-gujarati-body'
                  )}
                  lang={venue.resolvedLang}
                >
                  {venue.text}
                </dd>
              </div>
            </dl>

            <p
              lang={description.resolvedLang}
              className={cn(
                'whitespace-pre-line text-base leading-relaxed text-charcoal/85',
                description.resolvedLang === 'gu' && 'font-gujarati-body leading-loose'
              )}
            >
              {description.text}
            </p>
          </Card>

          {relatedPhotos.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-2xl font-semibold text-charcoal">
                {t('events.relatedPhotosTitle')}
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {relatedPhotos.map((photo) => {
                  const caption = resolveField(photo.caption, '');
                  return (
                    <ResponsiveImage
                      key={photo._id}
                      src={photo.url}
                      alt={caption.text || title.text}
                      placeholderLabel={t('common.photoRequired')}
                      lang={language}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </Container>
      </Section>
    </>
  );
}
