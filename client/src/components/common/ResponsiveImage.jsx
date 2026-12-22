import { useState } from 'react';
import { cn } from '../../utils/cn.js';

const ASPECT_CLASSES = {
  hero: 'min-h-[26rem] sm:min-h-[32rem] lg:min-h-[38rem]',
  banner: 'min-h-[14rem] sm:min-h-[17rem]',
  landscape: 'aspect-[16/10]',
  portrait: 'aspect-[3/4]',
  square: 'aspect-square',
  auto: '',
};

/**
 * Heritage-styled image frame with lazy loading, error fallback, and explicit placeholder state
 * when an official photograph has not yet been supplied by the Mandal.
 */
export function ResponsiveImage({
  src,
  alt,
  aspect = 'landscape',
  priority = false,
  placeholderLabel,
  className = '',
  imgClassName = '',
  lang,
}) {
  const [hasError, setHasError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const aspectClass = ASPECT_CLASSES[aspect] ?? ASPECT_CLASSES.landscape;
  const showPlaceholder = !src || hasError;

  if (showPlaceholder) {
    return (
      <div
        role="img"
        aria-label={alt || placeholderLabel || 'Photograph pending from Mandal'}
        className={cn(
          'relative flex w-full items-center justify-center overflow-hidden border border-bronze/25 bg-sandstone/45 text-charcoal',
          aspectClass,
          className
        )}
      >
        {/* Subtle heritage architectural backdrop */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 220"
          className="pointer-events-none absolute inset-0 h-full w-full text-bronze/15"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          <path
            d="M0 185 H400 M40 185 V125 C40 102 70 90 95 90 C120 90 150 102 150 125 V185 M150 185 V105 C150 75 175 55 200 42 C225 55 250 75 250 105 V185 M250 185 V125 C250 102 280 90 305 90 C330 90 360 102 360 125 V185"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <circle cx="200" cy="30" r="6" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <div
          lang={lang}
          className={cn(
            'relative z-10 mx-4 max-w-xs border border-bronze/30 bg-ivory/85 px-4 py-2.5 text-center backdrop-blur-sm',
            lang === 'gu' && 'font-gujarati-body'
          )}
        >
          <p className="text-xs font-medium text-charcoal/80">
            {placeholderLabel || '[PHOTOGRAPH REQUIRED FROM MANDAL]'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative w-full overflow-hidden border border-bronze/20 bg-sandstone/30',
        aspectClass,
        className
      )}
    >
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-sandstone/60 motion-reduce:animate-none"
        />
      )}
      <img
        src={src}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        onLoad={() => setLoaded(true)}
        onError={() => setHasError(true)}
        className={cn(
          'h-full w-full object-cover transition-opacity duration-300 motion-reduce:transition-none',
          loaded ? 'opacity-100' : 'opacity-0',
          imgClassName
        )}
      />
    </div>
  );
}
