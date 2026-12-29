import { cn } from '../../utils/cn.js';

const HEADING_LEVELS = {
  h1: 'text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl',
  h2: 'text-2xl font-semibold tracking-tight sm:text-3xl',
  h3: 'text-xl font-semibold tracking-tight sm:text-2xl',
  h4: 'text-lg font-semibold',
};

const ALIGN_CLASSES = {
  left: 'text-left',
  center: 'mx-auto text-center',
};

/**
 * Editorial section heading supporting semantic heading levels, optional eyebrow, and description.
 */
export function SectionHeading({
  title,
  description,
  eyebrow,
  as = 'h2',
  align = 'left',
  lang,
  titleId,
  className = '',
  ...props
}) {
  const HeadingTag = HEADING_LEVELS[as] ? as : 'h2';
  const headingSizeClass = HEADING_LEVELS[HeadingTag];
  const alignClass = ALIGN_CLASSES[align] || ALIGN_CLASSES.left;
  const isGujarati = lang === 'gu';

  return (
    <div
      lang={lang}
      className={cn('max-w-2xl', alignClass, className)}
      {...props}
    >
      {eyebrow && (
        <p
          className={cn(
            'mb-2 text-xs font-medium text-bronze',
            isGujarati ? 'font-gujarati-body' : 'uppercase tracking-[0.2em]'
          )}
        >
          {eyebrow}
        </p>
      )}
      <HeadingTag
        id={titleId}
        className={cn(
          headingSizeClass,
          'text-inherit',
          isGujarati && 'font-gujarati-heading tracking-normal'
        )}
      >
        {title}
      </HeadingTag>
      {description && (
        <p
          className={cn(
            'mt-3 text-sm leading-relaxed opacity-80 sm:text-base',
            isGujarati && 'font-gujarati-body'
          )}
        >
          {description}
        </p>
      )}
    </div>
  );
}
