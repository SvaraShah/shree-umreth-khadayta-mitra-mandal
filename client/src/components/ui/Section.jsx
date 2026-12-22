import { cn } from '../../utils/cn.js';

const VARIANT_CLASSES = {
  ivory: 'bg-ivory text-charcoal',
  sandstone: 'bg-sandstone/40 text-charcoal',
  charcoal: 'bg-charcoal text-ivory',
};

const SPACING_CLASSES = {
  none: '',
  sm: 'py-8 sm:py-10',
  md: 'py-12 sm:py-16 lg:py-20',
  lg: 'py-16 sm:py-20 lg:py-24',
};

/**
 * Page section wrapper providing consistent vertical rhythm and approved background surfaces.
 */
export function Section({
  as = 'section',
  variant = 'ivory',
  spacing = 'md',
  bordered = false,
  className = '',
  children,
  ...props
}) {
  const Component = as;
  const variantClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.ivory;
  const spacingClass = SPACING_CLASSES[spacing] ?? SPACING_CLASSES.md;

  return (
    <Component
      className={cn(
        variantClass,
        spacingClass,
        bordered && 'border-y border-bronze/20',
        className
      )}
      {...props}
    >
      {children}
    </Component>
  );
}
