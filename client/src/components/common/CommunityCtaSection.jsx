import { useLanguage } from '../../context/LanguageContext.jsx';
import { cn } from '../../utils/cn.js';
import { ButtonLink } from '../ui/Button.jsx';
import { Container } from '../ui/Container.jsx';
import { Section } from '../ui/Section.jsx';

/**
 * Reusable heritage-styled closing engagement CTA section across internal public pages.
 */
export function CommunityCtaSection({
  variant = 'ivory',
  bordered = false,
  eyebrow,
  title,
  description,
  primaryAction,
  secondaryAction,
}) {
  const { language, isGujarati } = useLanguage();

  return (
    <Section variant={variant} spacing="md" bordered={bordered}>
      <Container>
        <div
          lang={language}
          className="rounded-sm border border-bronze/30 border-t-4 border-t-burgundy bg-ivory-surface p-6 heritage-card-shadow sm:p-8 lg:p-10"
        >
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              {eyebrow && (
                <p
                  className={cn(
                    'mb-2 text-xs font-semibold text-burgundy',
                    isGujarati ? 'font-gujarati-body text-sm' : 'uppercase tracking-[0.2em]'
                  )}
                >
                  {eyebrow}
                </p>
              )}
              <h2
                className={cn(
                  'font-heading text-2xl font-semibold tracking-tight text-burgundy-dark sm:text-3xl',
                  isGujarati && 'font-gujarati-heading leading-snug tracking-normal'
                )}
              >
                {title}
              </h2>
              {description && (
                <p
                  className={cn(
                    'mt-2.5 text-sm leading-relaxed text-charcoal/85 sm:text-base',
                    isGujarati && 'font-gujarati-body leading-loose'
                  )}
                >
                  {description}
                </p>
              )}
            </div>

            <div className="flex w-full flex-wrap gap-3 lg:w-auto lg:shrink-0 lg:justify-end">
              {primaryAction && (
                <ButtonLink
                  to={primaryAction.to}
                  variant="burgundy"
                  size="md"
                  className={cn(
                    'w-full rounded-sm sm:w-auto',
                    isGujarati && 'font-gujarati-body tracking-normal'
                  )}
                >
                  {primaryAction.label} &rarr;
                </ButtonLink>
              )}
              {secondaryAction && (
                <ButtonLink
                  to={secondaryAction.to}
                  variant="ivoryOutline"
                  size="md"
                  className={cn(
                    'w-full rounded-sm sm:w-auto',
                    isGujarati && 'font-gujarati-body tracking-normal'
                  )}
                >
                  {secondaryAction.label}
                </ButtonLink>
              )}
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
}
