import { useLanguage } from '../../context/LanguageContext.jsx';
import { cn } from '../../utils/cn.js';

/**
 * Accessible EN / ગુજરાતી segmented switcher that preserves the current page route.
 */
export function LanguageSwitcher({ variant = 'light', className = '' }) {
  const { language, switchLanguage, t } = useLanguage();

  const containerClass =
    variant === 'dark'
      ? 'border-ivory/30 bg-burgundy/50'
      : 'border-bronze/40 bg-ivory';

  const getButtonClass = (isActive) => {
    if (isActive) {
      return variant === 'dark'
        ? 'bg-ivory text-burgundy-dark font-semibold'
        : 'bg-burgundy text-ivory font-semibold';
    }
    return variant === 'dark'
      ? 'text-ivory/90 hover:text-ivory'
      : 'text-charcoal/85 hover:text-burgundy';
  };

  const focusClass =
    variant === 'dark'
      ? 'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ivory'
      : 'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-burgundy';

  return (
    <div
      role="group"
      aria-label={t('nav.languageSwitcherLabel')}
      className={cn(
        'inline-flex shrink-0 items-center rounded-sm border p-0.5',
        containerClass,
        className
      )}
    >
      <button
        type="button"
        onClick={() => switchLanguage('en')}
        aria-pressed={language === 'en'}
        className={cn(
          'min-h-8 whitespace-nowrap rounded-[2px] px-3 py-1 text-xs font-medium tracking-wide transition-colors',
          focusClass,
          getButtonClass(language === 'en')
        )}
      >
        EN
      </button>
      <button
        type="button"
        lang="gu"
        onClick={() => switchLanguage('gu')}
        aria-pressed={language === 'gu'}
        className={cn(
          'min-h-8 whitespace-nowrap rounded-[2px] px-3 py-1 font-gujarati-body text-xs font-medium transition-colors',
          focusClass,
          getButtonClass(language === 'gu')
        )}
      >
        ગુજરાતી
      </button>
    </div>
  );
}
