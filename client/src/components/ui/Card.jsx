import { cn } from '../../utils/cn.js';

const VARIANT_CLASSES = {
  default: 'border border-bronze/25 bg-ivory',
  sandstone: 'border border-bronze/30 bg-sandstone/40',
  subtle: 'border border-bronze/20 bg-sandstone/20',
};

const PADDING_CLASSES = {
  none: '',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-6 sm:p-8',
};

/**
 * Reusable editorial card surface with restrained borders and consistent internal spacing.
 */
export function Card({
  as = 'div',
  variant = 'default',
  padding = 'md',
  interactive = false,
  className = '',
  children,
  ...props
}) {
  const Component = as;
  const variantClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.default;
  const paddingClass = PADDING_CLASSES[padding] ?? PADDING_CLASSES.md;

  return (
    <Component
      className={cn(
        variantClass,
        paddingClass,
        interactive && 'transition-colors duration-150 hover:border-bronze/60',
        className
      )}
      {...props}
    >
      {children}
    </Component>
  );
}
