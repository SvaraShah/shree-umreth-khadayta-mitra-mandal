import { useLanguage } from '../../context/LanguageContext.jsx';
import { cn } from '../../utils/cn.js';
import { formatDisplayDate } from '../../utils/eventsAdapter.js';
import { ResponsiveImage } from '../common/ResponsiveImage.jsx';
import { Badge } from '../ui/Badge.jsx';
import { ButtonLink } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';

/**
 * Editorial event card supporting both published CMS events and clearly labeled
 * illustrative demonstration records.
 */
export function EventCard({ event, isUpcoming = true }) {
  const { language, t, resolveField, toLocalizedPath } = useLanguage();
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
      className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-center"
    >
      <div className="md:col-span-5">
        <ResponsiveImage
          src={event.coverImage?.url}
          alt={altText}
          aspect="landscape"
          placeholderLabel={t('common.photoRequired')}
          lang={language}
        />
      </div>

      <div className="space-y-3 md:col-span-7">
        <div className="flex flex-wrap items-center gap-2">
          {event.isDemo ? (
            <Badge variant="outline">{t('common.demoBadge')}</Badge>
          ) : (
            <Badge variant={isUpcoming ? 'solid' : 'outline'}>
              {isUpcoming ? t('events.statusUpcoming') : t('events.statusPast')}
            </Badge>
          )}
          {dateText && (
            <span className="text-xs font-medium text-bronze">
              {dateText}
              {timeText.text ? ` · ${timeText.text}` : ''}
            </span>
          )}
        </div>

        <h3
          lang={title.resolvedLang}
          className={cn(
            'text-2xl font-semibold text-charcoal',
            title.resolvedLang === 'gu' && 'font-gujarati-heading'
          )}
        >
          {title.text}
        </h3>

        {venue.text && (
          <p className="text-xs font-medium text-charcoal/75">
            {t('events.venueLabel')}: <span lang={venue.resolvedLang}>{venue.text}</span>
          </p>
        )}

        <p
          lang={description.resolvedLang}
          className="text-sm leading-relaxed text-charcoal/80"
        >
          {description.text}
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <ButtonLink
            to={toLocalizedPath(`/events/${event.slug}`)}
            variant="outline"
            size="sm"
          >
            {t('common.viewDetails')} &rarr;
          </ButtonLink>

          {event.albumId && (
            <ButtonLink
              to={toLocalizedPath(`/gallery?album=${encodeURIComponent(event.albumId)}`)}
              variant="secondary"
              size="sm"
            >
              {t('events.relatedAlbum')}
            </ButtonLink>
          )}
        </div>
      </div>
    </Card>
  );
}
