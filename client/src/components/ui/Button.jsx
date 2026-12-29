import { Link } from 'react-router-dom';
import { cn } from '../../utils/cn.js';

const VARIANT_CLASSES = {
  primary:
    'border-charcoal bg-charcoal text-ivory hover:border-bronze hover:bg-bronze',
  secondary:
    'border-bronze/40 bg-sandstone text-charcoal hover:border-bronze hover:bg-sandstone/80',
  outline:
    'border-bronze bg-transparent text-charcoal hover:bg-sandstone/50',
  ivory:
    'border-ivory bg-ivory text-charcoal hover:border-sandstone hover:bg-sandstone',
  ivoryOutline:
    'border-bronze/50 bg-ivory-surface text-charcoal hover:border-burgundy hover:text-burgundy focus-visible:outline-burgundy',
  burgundy:
    'border-burgundy bg-burgundy text-ivory hover:border-burgundy-dark hover:bg-burgundy-dark focus-visible:outline-burgundy',
  glassDark:
    'border-ivory/35 bg-charcoal/60 text-ivory backdrop-blur-md hover:border-bronze hover:bg-bronze/80',
};

const SIZE_CLASSES = {
  sm: 'min-h-9 px-3.5 py-1.5 text-xs',
  md: 'min-h-11 px-5 py-2.5 text-sm',
  lg: 'min-h-12 px-6 py-3 text-base',
};

const BASE_BUTTON_CLASS =
  'inline-flex items-center justify-center gap-2 border font-medium tracking-wide transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze';

/**
 * Accessible editorial button component supporting primary, secondary, and outline variants.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  fullWidth = false,
  className = '',
  children,
  ...props
}) {
  const variantClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        BASE_BUTTON_CLASS,
        'disabled:cursor-not-allowed disabled:opacity-50',
        variantClass,
        sizeClass,
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/**
 * React Router link styled identically to the design-system Button variants.
 */
export function ButtonLink({
  to,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  children,
  ...props
}) {
  const variantClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <Link
      to={to}
      className={cn(
        BASE_BUTTON_CLASS,
        variantClass,
        sizeClass,
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {children}
    </Link>
  );
}
