import { cn } from '../../utils/cn.js';

const VARIANT_CLASSES = {
  default: 'border-bronze/35 bg-sandstone/60 text-charcoal',
  accent: 'border-bronze bg-bronze/15 text-charcoal',
  solid: 'border-charcoal bg-charcoal text-ivory',
  burgundy: 'border-burgundy bg-burgundy text-ivory',
  outline: 'border-bronze/60 bg-transparent text-charcoal',
};

/**
 * Compact label component for categories, tenures, and publication statuses.
 */
export function Badge({
  variant = 'default',
  lang,
  className = '',
  children,
  ...props
}) {
  const variantClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.default;

  return (
    <span
      lang={lang}
      className={cn(
        'inline-flex items-center border px-2.5 py-0.5 text-xs font-medium tracking-wide',
        lang === 'gu' && 'font-gujarati-body tracking-normal',
        variantClass,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
