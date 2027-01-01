import { getLocalizedField } from './localization.js';

const DATE_ONLY_ISO_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Normalizes a date string or Date object to a valid Date, or null when invalid.
 * Date-only ISO strings (YYYY-MM-DD) are parsed in local calendar time so same-day
 * events never shift backward into the previous day in UTC-negative timezones.
 */
export function parseEventDate(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    const dateOnlyMatch = trimmed.match(DATE_ONLY_ISO_REGEX);
    if (dateOnlyMatch) {
      const year = Number(dateOnlyMatch[1]);
      const month = Number(dateOnlyMatch[2]);
      const day = Number(dateOnlyMatch[3]);
      const localDate = new Date(year, month - 1, day);
      if (
        localDate.getFullYear() === year &&
        localDate.getMonth() === month - 1 &&
        localDate.getDate() === day
      ) {
        return localDate;
      }
      return null;
    }
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Returns the start of the calendar day in local time for date comparisons.
 */
function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Filters published upcoming events using actual publication status and event date.
 * Excludes drafts, unpublished, archived, and past events.
 */
export function getUpcomingPublishedEvents(events = [], referenceDate = new Date()) {
  if (!Array.isArray(events) || events.length === 0) {
    return [];
  }

  const todayStart = startOfDay(referenceDate);

  return events
    .filter((event) => {
      if (!event || event.status !== 'published') return false;
      const eventDate = parseEventDate(event.eventDate);
      if (!eventDate) return false;
      return startOfDay(eventDate) >= todayStart;
    })
    .sort((a, b) => parseEventDate(a.eventDate) - parseEventDate(b.eventDate));
}

/**
 * Filters published past events sorted from most recent to oldest.
 */
export function getPastPublishedEvents(events = [], referenceDate = new Date()) {
  if (!Array.isArray(events) || events.length === 0) {
    return [];
  }

  const todayStart = startOfDay(referenceDate);

  return events
    .filter((event) => {
      if (!event || event.status !== 'published') return false;
      const eventDate = parseEventDate(event.eventDate);
      if (!eventDate) return false;
      return startOfDay(eventDate) < todayStart;
    })
    .sort((a, b) => parseEventDate(b.eventDate) - parseEventDate(a.eventDate));
}

/**
 * Formats an event date for English or Gujarati presentation.
 */
export function formatDisplayDate(value, language = 'en') {
  const parsed = parseEventDate(value);
  if (!parsed) return '';

  const locale = language === 'gu' ? 'gu-IN' : 'en-IN';
  try {
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return parsed.toISOString().slice(0, 10);
  }
}

/**
 * Resolves the published GalleryAlbum associated with a published Event via either
 * event.albumId or album.eventId, ensuring unpublished albums never leak publicly.
 */
export function findPublishedAlbumForEvent(event, albums = []) {
  if (!event || !Array.isArray(albums) || albums.length === 0) {
    return null;
  }

  const eventId = event._id || event.id;
  const publishedAlbums = albums.filter(
    (album) => album && album.status === 'published'
  );

  if (event.albumId) {
    const directMatch = publishedAlbums.find(
      (album) => (album._id || album.id) === event.albumId
    );
    if (directMatch) return directMatch;
  }

  if (eventId) {
    return (
      publishedAlbums.find((album) => album.eventId === eventId) || null
    );
  }

  return null;
}

/**
 * Builds announcement bar display items from verified upcoming published events.
 */
export function buildEventAnnouncements(events = [], language = 'en', referenceDate = new Date()) {
  return getUpcomingPublishedEvents(events, referenceDate).map((event) => {
    const title = getLocalizedField(event.title, language);
    const venue = getLocalizedField(event.venue, language, '');
    return {
      id: event._id || event.slug,
      slug: event.slug,
      title: title.text,
      titleLang: title.resolvedLang,
      dateText: formatDisplayDate(event.eventDate, language),
      venue: venue.text,
    };
  });
}
