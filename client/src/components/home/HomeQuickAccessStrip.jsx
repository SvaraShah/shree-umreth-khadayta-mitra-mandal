import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { cn } from '../../utils/cn.js';
import { Container } from '../ui/Container.jsx';

const QUICK_ACCESS_ICONS = {
  community: (
    <path d="M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1m18 0v-1a4 4 0 0 0-3-3.87M13.5 3.13a4 4 0 0 1 0 7.75M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
  ),
  events: (
    <>
      <rect x="3" y="4" width="18" height="17" rx="1.5" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </>
  ),
  gallery: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1.5" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m21 15-4.5-4.5-4 4-2.5-2.5L3 18" />
    </>
  ),
  news: (
    <>
      <path d="M4 5a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5Z" />
      <path d="M17 8h2a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2h-1M8 9h5M8 13h5M8 17h3" />
    </>
  ),
  involved: (
    <path d="M12 20s-7-4.35-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.65-7 10-7 10Z" />
  ),
};

function QuickAccessIcon({ id }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5 shrink-0 text-burgundy transition-transform duration-150 group-hover:scale-105"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {QUICK_ACCESS_ICONS[id] || QUICK_ACCESS_ICONS.community}
    </svg>
  );
}

/**
 * Floating five-item heritage quick-access navigation strip overlapping the hero bottom edge
 * on tablet/desktop viewports and stacking cleanly on mobile.
 */
export function HomeQuickAccessStrip() {
  const { language, isGujarati, t, toLocalizedPath } = useLanguage();
  const items = t('home.quickAccess.items');

  if (!Array.isArray(items) || items.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={t('home.quickAccess.regionLabel')}
      lang={language}
      className="relative z-20 -mt-8 sm:-mt-11 lg:-mt-13"
    >
      <Container>
        <nav
          aria-label={t('home.quickAccess.regionLabel')}
          className="overflow-hidden rounded-sm border border-bronze/30 bg-ivory-surface heritage-floating-shadow"
        >
          <ul className="grid grid-cols-1 divide-y divide-bronze/20 md:grid-cols-5 md:divide-x md:divide-y-0">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  to={toLocalizedPath(item.path)}
                  className={cn(
                    'group flex h-full items-center gap-3.5 px-4 py-3.5 transition-colors duration-150',
                    'hover:bg-sandstone/35 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-burgundy',
                    'md:flex-col md:items-center md:justify-center md:gap-2 md:px-3 md:py-5 md:text-center lg:px-4'
                  )}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-bronze/25 bg-ivory transition-colors group-hover:border-burgundy/40 group-hover:bg-ivory-surface">
                    <QuickAccessIcon id={item.id} />
                  </span>

                  <span className="min-w-0">
                    <span
                      className={cn(
                        'block text-sm font-semibold text-charcoal transition-colors group-hover:text-burgundy',
                        isGujarati && 'font-gujarati-heading leading-snug'
                      )}
                    >
                      {item.title}
                    </span>
                    <span
                      className={cn(
                        'mt-0.5 block text-xs text-charcoal/70',
                        isGujarati && 'font-gujarati-body'
                      )}
                    >
                      {item.subtitle}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
    </section>
  );
}
