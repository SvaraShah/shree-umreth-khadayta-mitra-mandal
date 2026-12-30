import { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { cn } from '../../utils/cn.js';

/**
 * Accessible password input with an explicit show/hide visibility toggle.
 */
export function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  disabled = false,
  required = false,
  error = null,
}) {
  const { isGujarati, t } = useLanguage();
  const [visible, setVisible] = useState(false);

  const errorId = error ? `${id}-error` : undefined;

  return (
    <div>
      <label
        htmlFor={id}
        className={cn(
          'block text-xs font-semibold text-charcoal',
          isGujarati && 'font-gujarati-body'
        )}
      >
        {label} {required ? '*' : ''}
      </label>

      <div className="relative mt-1.5">
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          required={required}
          disabled={disabled}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={errorId}
          className={cn(
            'w-full rounded-sm border border-bronze/35 bg-ivory py-2.5 pl-3.5 pr-20 text-sm text-charcoal placeholder:text-charcoal/50 focus:border-burgundy focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-burgundy disabled:cursor-not-allowed disabled:opacity-60',
            isGujarati && 'font-gujarati-body',
            error && 'border-burgundy'
          )}
        />

        <button
          type="button"
          disabled={disabled}
          aria-pressed={visible}
          aria-label={
            visible
              ? `${t('adminAuth.hidePassword')} (${label})`
              : `${t('adminAuth.showPassword')} (${label})`
          }
          onClick={() => setVisible((prev) => !prev)}
          className={cn(
            'absolute inset-y-1.5 right-1.5 inline-flex items-center rounded-sm border border-bronze/30 bg-ivory-surface px-2.5 text-xs font-medium text-charcoal/85 transition-colors hover:border-burgundy hover:text-burgundy focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-burgundy disabled:cursor-not-allowed disabled:opacity-50',
            isGujarati && 'font-gujarati-body'
          )}
        >
          {visible ? t('adminAuth.hidePassword') : t('adminAuth.showPassword')}
        </button>
      </div>

      {error && (
        <p
          id={errorId}
          className={cn(
            'mt-1 text-xs font-medium text-burgundy',
            isGujarati && 'font-gujarati-body'
          )}
        >
          {error}
        </p>
      )}
    </div>
  );
}
