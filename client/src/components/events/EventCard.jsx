import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePublicSite } from '../../context/PublicSiteContext.jsx';
import { cn } from '../../utils/cn.js';
import {
  findPublishedAlbumForEvent,
  formatDisplayDate,
} from '../../utils/eventsAdapter.js';
import { ResponsiveImage } from '../common/ResponsiveImage.jsx';
import { Badge } from '../ui/Badge.jsx';
import { ButtonLink } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';

/**
 * Editorial event card supporting both published CMS events and clearly labeled
 * illustrative demonstration records.
 */
export function EventCard({ event, isUpcoming = true, albums: albumsProp }) {
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const { galleryData } = usePublicSite();
  const albums = albumsProp !== undefined ? albumsProp : galleryData.albums || [];
  const linkedAlbum = findPublishedAlbumForEvent(event, albums);
  const linkedAlbumId = linkedAlbum?._id || linkedAlbum?.id || null;
  const title = resolveField(event.title);
  const venue = resolveField(event.venue);
  const description = resolveField(event.summary || event.description);
  const timeText = resolveField(event.timeText, '');
  const altText = event.coverImage?.alt
    ? resolveField(event.coverImage.alt).text
    : title.text;
  const dateText = event.isDemo
    ? resolveField(event.displayDateLabel).text
    : formatDisplayDate(event.eventDate, language);

  return (
    <Card
      as="article"
      variant="default"
      padding="md"
      interactive
      className="grid grid-cols-1 gap-6 rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow hover:border-burgundy/45 md:grid-cols-12 md:items-center"
    >
      <div className="md:col-span-5">
        <ResponsiveImage
          src={event.coverImage?.url}
          alt={altText}
          aspect="landscape"
          placeholderLabel={t('common.photoRequired')}
          lang={language}
          className="rounded-sm"
        />
      </div>

      <div className="space-y-3 md:col-span-7">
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
          {dateText && (
            <span className={cn('text-xs font-medium text-bronze', isGujarati && 'font-gujarati-body')}>
              {dateText}
              {timeText.text ? ` · ${timeText.text}` : ''}
            </span>
          )}
        </div>

        <h3
          lang={title.resolvedLang}
          className={cn(
            'font-heading text-2xl font-semibold text-burgundy-dark',
            title.resolvedLang === 'gu' && 'font-gujarati-heading'
          )}
        >
          {title.text}
        </h3>

        {venue.text && (
          <p className={cn('text-xs font-medium text-charcoal/75', isGujarati && 'font-gujarati-body')}>
            {t('events.venueLabel')}: <span lang={venue.resolvedLang}>{venue.text}</span>
          </p>
        )}

        <p
          lang={description.resolvedLang}
          className={cn(
            'text-sm leading-relaxed text-charcoal/80',
            description.resolvedLang === 'gu' && 'font-gujarati-body leading-loose'
          )}
        >
          {description.text}
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <ButtonLink
            to={toLocalizedPath(`/events/${event.slug}`)}
            variant="outline"
            size="sm"
            className={cn(
              'rounded-sm hover:border-burgundy hover:text-burgundy focus-visible:outline-burgundy',
              isGujarati && 'font-gujarati-body tracking-normal'
            )}
          >
            {t('common.viewDetails')} &rarr;
          </ButtonLink>

          {linkedAlbumId && (
            <ButtonLink
              to={toLocalizedPath(`/gallery?album=${encodeURIComponent(linkedAlbumId)}`)}
              variant="ivoryOutline"
              size="sm"
              className={cn('rounded-sm', isGujarati && 'font-gujarati-body tracking-normal')}
            >
              {t('events.relatedAlbum')}
            </ButtonLink>
          )}
        </div>
      </div>
    </Card>
  );
}
