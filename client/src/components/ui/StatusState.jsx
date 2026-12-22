import { cn } from '../../utils/cn.js';
import { Button } from './Button.jsx';

const VARIANT_CONFIG = {
  loading: {
    container: 'border-bronze/25 bg-sandstone/30 text-charcoal',
    role: 'status',
    ariaLive: 'polite',
    defaultTitle: 'Loading',
  },
  error: {
    container: 'border-bronze bg-ivory text-charcoal',
    role: 'alert',
    ariaLive: 'assertive',
    defaultTitle: 'Unable to load content',
  },
  empty: {
    container: 'border-bronze/25 bg-sandstone/25 text-charcoal',
    role: 'status',
    ariaLive: 'polite',
    defaultTitle: 'No content available',
  },
  info: {
    container: 'border-bronze/30 bg-sandstone/35 text-charcoal',
    role: 'status',
    ariaLive: 'polite',
    defaultTitle: 'Notice',
  },
};

/**
 * Accessible state banner for loading, error, empty, and informational UI states.
 */
export function StatusState({
  variant = 'info',
  title,
  message,
  actionLabel,
  onAction,
  actionDisabled = false,
  lang,
  className = '',
  children,
  ...props
}) {
  const config = VARIANT_CONFIG[variant] || VARIANT_CONFIG.info;
  const resolvedTitle = title || config.defaultTitle;
  const isLoading = variant === 'loading';

  return (
    <div
      role={config.role}
      aria-live={config.ariaLive}
      aria-busy={isLoading || undefined}
      lang={lang}
      className={cn(
        'border p-6 text-left sm:p-8',
        config.container,
        lang === 'gu' && 'font-gujarati-body',
        className
      )}
      {...props}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          {isLoading && (
            <span
              aria-hidden="true"
              className="mt-1 h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-bronze/30 border-t-charcoal motion-reduce:animate-none"
            />
          )}
          <div>
            <p className="font-medium text-charcoal">{resolvedTitle}</p>
            {message && (
              <p className="mt-1 text-sm leading-relaxed text-charcoal/80">
                {message}
              </p>
            )}
            {children && <div className="mt-3">{children}</div>}
          </div>
        </div>

        {actionLabel && typeof onAction === 'function' && (
          <Button
            variant="outline"
            size="sm"
            onClick={onAction}
            disabled={actionDisabled}
            className="shrink-0"
          >
            {actionLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
