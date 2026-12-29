import { useParams } from 'react-router-dom';
import { PageBanner } from '../../components/common/PageBanner.jsx';
import { ResponsiveImage } from '../../components/common/ResponsiveImage.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { ButtonLink } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Container } from '../../components/ui/Container.jsx';
import { Section } from '../../components/ui/Section.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { demoEvents } from '../../data/content/demoShowcaseContent.js';
import {
  events as defaultEvents,
  galleryImages as defaultGalleryImages,
  siteSettings,
} from '../../data/content/mandalContent.js';
import { formatDisplayDate, parseEventDate } from '../../utils/eventsAdapter.js';
import { cn } from '../../utils/cn.js';

export default function EventDetailPage({
  events = defaultEvents,
  galleryImages = defaultGalleryImages,
}) {
  const { slug } = useParams();
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();

  const realEvent = events.find(
    (item) => item && item.status === 'published' && item.slug === slug
  );
  const demoEvent =
    events.length === 0 ? demoEvents.find((item) => item.slug === slug) : null;
  const event = realEvent || demoEvent || null;

  if (!event) {
    return (
      <>
        <PageBanner
          title={t('events.title')}
          backgroundImage={siteSettings.bannerImages.diyas}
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

  const relatedPhotos = event.albumId
    ? galleryImages.filter((img) => img.albumId === event.albumId)
    : [];

  return (
    <>
      <PageBanner
        title={title.text}
        backgroundImage={event.coverImage?.url || siteSettings.bannerImages.diyas}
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
              {dateDisplay && <Badge variant="accent" lang={language}>{dateDisplay}</Badge>}
            </div>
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
                <dd className={cn('mt-1 font-medium text-charcoal', isGujarati && 'font-gujarati-body')}>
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
                  <dd className={cn('mt-1 font-medium text-charcoal', isGujarati && 'font-gujarati-body')}>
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
