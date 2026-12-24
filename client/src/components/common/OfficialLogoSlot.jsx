import { useState } from 'react';
import { siteVisualAssets } from '../../assets/images/index.js';
import { cn } from '../../utils/cn.js';

const SIZE_CLASSES = {
  sm: 'h-9 sm:h-10',
  md: 'h-11 sm:h-12',
  lg: 'h-12 sm:h-14',
};

/**
 * Displays the genuine supplied official Mandal logo preserving original artwork,
 * colours, transparency, and natural aspect ratio across header, footer, and brand lockups.
 */
export function OfficialLogoSlot({
  logoSrc = null,
  alt = 'Shree Umreth Khadayta Mitra Mandal',
  size = 'md',
  variant = 'light',
  className = '',
}) {
  const [customFailed, setCustomFailed] = useState(false);

  const resolvedSrc =
    logoSrc && !customFailed ? logoSrc : siteVisualAssets.officialLogo;
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const wrapperToneClass =
    variant === 'dark' ? 'rounded-sm bg-ivory/95 px-1.5 py-1' : '';

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center',
        sizeClass,
        wrapperToneClass,
        className
      )}
    >
      <img
        src={resolvedSrc}
        alt={alt}
        width={120}
        height={120}
        decoding="async"
        onError={() => {
          if (logoSrc && logoSrc !== siteVisualAssets.officialLogo && !customFailed) {
            setCustomFailed(true);
          }
        }}
        className="h-full w-auto object-contain"
      />
    </span>
  );
}
