import { Link } from 'react-router-dom';
import { Container } from '../ui/Container.jsx';
import { cn } from '../../utils/cn.js';

/**
 * Editorial dark-charcoal page banner matching the reference design across internal pages.
 */
export function PageBanner({
  title,
  subtitle,
  breadcrumbs = [],
  backgroundImage = null,
  lang,
}) {
  const isGujarati = lang === 'gu';

  return (
    <section
      aria-label={title}
      lang={lang}
      className="relative overflow-hidden border-b border-bronze/30 bg-charcoal text-ivory"
    >
      {backgroundImage ? (
        <img
          src={backgroundImage}
          alt=""
          aria-hidden="true"
          width={1600}
          height={540}
          loading="eager"
          className="absolute inset-0 h-full w-full object-cover opacity-50"
        />
      ) : (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_30%,rgba(139,115,85,0.22),transparent_60%)]"
          />
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 260"
            preserveAspectRatio="xMidYMid slice"
            className="pointer-events-none absolute inset-0 h-full w-full text-bronze/40"
            fill="none"
          >
            <path
              d="M0 230 H1200 M680 230 V140 C680 105 715 88 745 88 C775 88 810 105 810 140 V230 M810 230 V110 C810 70 855 42 900 26 C945 42 990 70 990 110 V230 M990 230 V140 C990 105 1025 88 1055 88 C1085 88 1120 105 1120 140 V230"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>
        </>
      )}

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-charcoal/95 via-charcoal/80 to-charcoal/45"
      />

      <Container className="relative z-10 py-12 sm:py-16 lg:py-20">
        {breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-3">
            <ol
              className={cn(
                'flex flex-wrap items-center gap-2 text-xs text-sandstone/85',
                isGujarati && 'font-gujarati-body'
              )}
            >
              {breadcrumbs.map((crumb, index) => {
                const isLast = index === breadcrumbs.length - 1;
                return (
                  <li key={`${crumb.label}-${index}`} className="flex items-center gap-2">
                    {index > 0 && (
                      <span aria-hidden="true" className="text-bronze">
                        &rsaquo;
                      </span>
                    )}
                    {crumb.to && !isLast ? (
                      <Link
                        to={crumb.to}
                        className="transition-colors hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span aria-current={isLast ? 'page' : undefined} className="text-ivory">
                        {crumb.label}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
        )}

        <h1
          className={cn(
            'text-3xl font-semibold tracking-tight text-ivory sm:text-4xl lg:text-5xl',
            isGujarati && 'font-gujarati-heading'
          )}
        >
          {title}
        </h1>

        {subtitle && (
          <p
            className={cn(
              'mt-3 max-w-2xl text-sm leading-relaxed text-sandstone/90 sm:text-base',
              isGujarati && 'font-gujarati-body'
            )}
          >
            {subtitle}
          </p>
        )}
      </Container>
    </section>
  );
}
