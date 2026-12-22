import { cn } from '../../utils/cn.js';

/**
 * Displays the official Mandal logo when supplied, or an explicit editorial emblem slot
 * without inventing an unofficial community crest.
 */
export function OfficialLogoSlot({
  logoSrc = null,
  alt = 'Shree Umreth Khadayta Mitra Mandal',
  size = 'md',
  variant = 'light',
  className = '',
}) {
  const sizeClass = size === 'sm' ? 'h-9 w-9' : 'h-11 w-11';
  const frameClass =
    variant === 'dark'
      ? 'border-ivory/35 bg-ivory/10 text-ivory'
      : 'border-bronze/50 bg-sandstone/60 text-charcoal';

  if (logoSrc) {
    return (
      <img
        src={logoSrc}
        alt={alt}
        className={cn(
          sizeClass,
          'shrink-0 border border-bronze/30 object-contain bg-ivory p-0.5',
          className
        )}
      />
    );
  }

  return (
    <span
      aria-label={`${alt} — official logo pending`}
      title="Official Mandal Logo Pending"
      className={cn(
        'inline-flex shrink-0 items-center justify-center border font-heading text-xs font-semibold tracking-wider',
        sizeClass,
        frameClass,
        className
      )}
    >
      UKMM
    </span>
  );
}
