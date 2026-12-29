import { Link } from 'react-router-dom';
import { cn } from '../../utils/cn.js';
import { Container } from '../ui/Container.jsx';

/**
 * Editorial heritage page banner aligned with the Ivory, Deep Burgundy, and Muted Bronze
 * visual system across all internal public pages.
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
      className="relative overflow-hidden border-b border-bronze/25 bg-sandstone text-charcoal"
    >
      {backgroundImage ? (
        <img
          src={backgroundImage}
          alt=""
          aria-hidden="true"
          width={1600}
          height={540}
          loading="eager"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 260"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full text-bronze/25"
          fill="none"
        >
          <path
            d="M0 230 H1200 M680 230 V140 C680 105 715 88 745 88 C775 88 810 105 810 140 V230 M810 230 V110 C810 70 855 42 900 26 C945 42 990 70 990 110 V230 M990 230 V140 C990 105 1025 88 1055 88 C1085 88 1120 105 1120 140 V230"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      )}

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-ivory/95 via-ivory/90 to-ivory/82 md:bg-gradient-to-r md:from-ivory/96 md:via-ivory/88 md:to-ivory/35"
      />

      <Container className="relative z-10 py-11 sm:py-14 lg:py-18">
        {breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-3">
            <ol
              className={cn(
                'flex flex-wrap items-center gap-2 text-xs text-charcoal/75',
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
                        className="transition-colors hover:text-burgundy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span
                        aria-current={isLast ? 'page' : undefined}
                        className="font-medium text-burgundy"
                      >
                        {crumb.label}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
        )}

        <div aria-hidden="true" className="mb-3 h-0.5 w-12 bg-burgundy" />

        <h1
          className={cn(
            'font-heading text-3xl font-semibold tracking-tight text-burgundy-dark sm:text-4xl lg:text-[2.75rem]',
            isGujarati && 'font-gujarati-heading leading-snug tracking-normal'
          )}
        >
          {title}
        </h1>

        {subtitle && (
          <p
            className={cn(
              'mt-3 max-w-2xl text-sm leading-relaxed text-charcoal/85 sm:text-base lg:text-lg',
              isGujarati && 'font-gujarati-body leading-loose'
            )}
          >
            {subtitle}
          </p>
        )}
      </Container>
    </section>
  );
}
