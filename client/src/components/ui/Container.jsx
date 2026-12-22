import { cn } from '../../utils/cn.js';

const SIZE_CLASSES = {
  narrow: 'max-w-4xl',
  default: 'max-w-6xl',
  wide: 'max-w-7xl',
};

/**
 * Centered layout container with consistent responsive horizontal padding and max-width constraints.
 */
export function Container({
  as = 'div',
  size = 'default',
  className = '',
  children,
  ...props
}) {
  const Component = as;
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.default;

  return (
    <Component
      className={cn('mx-auto w-full px-4 sm:px-6 lg:px-8', sizeClass, className)}
      {...props}
    >
      {children}
    </Component>
  );
}
