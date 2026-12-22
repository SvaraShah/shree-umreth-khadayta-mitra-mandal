import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { buildEventAnnouncements } from '../../utils/eventsAdapter.js';
import { cn } from '../../utils/cn.js';
import { Container } from '../ui/Container.jsx';

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event) => setReduced(event.matches);

    mediaQuery.addEventListener('change', onChange);
    return () => mediaQuery.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

/**
 * Dynamic upcoming-event announcement bar.
 * Renders ONLY when one or more upcoming published events exist; otherwise returns null
 * so zero unused space or placeholder strip appears on the page.
 */
export function AnnouncementBar({ events = [], intervalMs = 5500 }) {
  const { language, t, toLocalizedPath } = useLanguage();
  const prefersReducedMotion = usePrefersReducedMotion();

  const items = useMemo(
    () => buildEventAnnouncements(events, language),
    [events, language]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isDocumentVisible, setIsDocumentVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'
  );

  const count = items.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const handleVisibilityChange = () => {
      setIsDocumentVisible(document.visibilityState !== 'hidden');
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  useEffect(() => {
    if (count <= 1 || isPaused || !isDocumentVisible || prefersReducedMotion) {
      return undefined;
    }

    const timerId = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, intervalMs);

    return () => window.clearInterval(timerId);
  }, [count, intervalMs, isDocumentVisible, isPaused, prefersReducedMotion]);

  // Critical conditional rule: completely absent when no upcoming published events exist.
  if (count === 0) {
    return null;
  }

  const currentItem = items[safeIndex];
  const eventDetailUrl = toLocalizedPath(`/events/${currentItem.slug}`);

  const goPrevious = () => {
    setActiveIndex((prev) => (prev - 1 + count) % count);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % count);
  };

  const handleKeyDown = (event) => {
    if (count <= 1) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrevious();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goNext();
    }
  };

  return (
    <section
      aria-label={t('announcementBar.regionLabel')}
      aria-roledescription={count > 1 ? 'carousel' : undefined}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      onKeyDown={handleKeyDown}
      className="glass-charcoal border-x-0 border-t-0 text-ivory"
    >
      <Container className="py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5 sm:gap-3">
            <span className="inline-flex shrink-0 items-center border border-bronze/60 bg-bronze/25 px-2.5 py-0.5 text-xs font-medium text-ivory">
              {t('announcementBar.upcomingLabel')}
            </span>

            <Link
              to={eventDetailUrl}
              lang={currentItem.titleLang}
              className={cn(
                'truncate text-sm font-medium text-ivory underline-offset-4 hover:underline',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze',
                currentItem.titleLang === 'gu' && 'font-gujarati-body'
              )}
            >
              {currentItem.title}
            </Link>

            {currentItem.dateText && (
              <span className="text-xs text-sandstone/85">{currentItem.dateText}</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={eventDetailUrl}
              className="inline-flex min-h-8 items-center border border-ivory/30 bg-ivory/10 px-3 py-1 text-xs font-medium text-ivory transition-colors hover:border-bronze hover:bg-bronze focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
            >
              {t('announcementBar.viewDetails')} &rarr;
            </Link>

            {count > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={goPrevious}
                  aria-label={t('announcementBar.previous')}
                  className="inline-flex h-8 w-8 items-center justify-center border border-ivory/25 text-ivory transition-colors hover:border-bronze hover:bg-ivory/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
                >
                  <span aria-hidden="true">&lsaquo;</span>
                </button>
                <span className="px-1.5 text-xs text-sandstone/80" aria-live="polite">
                  {safeIndex + 1}/{count}
                </span>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label={t('announcementBar.next')}
                  className="inline-flex h-8 w-8 items-center justify-center border border-ivory/25 text-ivory transition-colors hover:border-bronze hover:bg-ivory/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
                >
                  <span aria-hidden="true">&rsaquo;</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
