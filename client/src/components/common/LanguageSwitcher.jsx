import { useLanguage } from '../../context/LanguageContext.jsx';
import { cn } from '../../utils/cn.js';

/**
 * Accessible EN / ગુજરાતી segmented switcher that preserves the current page route.
 */
export function LanguageSwitcher({ variant = 'light', className = '' }) {
  const { language, switchLanguage, t } = useLanguage();

  const containerClass =
    variant === 'dark'
      ? 'border-ivory/25 bg-charcoal/80'
      : 'border-bronze/35 bg-sandstone/60';

  const getButtonClass = (isActive) => {
    if (isActive) {
      return variant === 'dark'
        ? 'bg-ivory text-charcoal'
        : 'bg-charcoal text-ivory';
    }
    return variant === 'dark'
      ? 'text-ivory/80 hover:text-ivory'
      : 'text-charcoal/80 hover:text-charcoal';
  };

  return (
    <div
      role="group"
      aria-label={t('nav.languageSwitcherLabel')}
      className={cn(
        'inline-flex items-center border p-0.5',
        containerClass,
        className
      )}
    >
      <button
        type="button"
        onClick={() => switchLanguage('en')}
        aria-pressed={language === 'en'}
        className={cn(
          'min-h-8 px-2.5 py-1 text-xs font-medium tracking-wide transition-colors',
          'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-bronze',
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
          'min-h-8 px-2.5 py-1 font-gujarati-body text-xs font-medium transition-colors',
          'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-bronze',
          getButtonClass(language === 'gu')
        )}
      >
        ગુજ
      </button>
    </div>
  );
}
