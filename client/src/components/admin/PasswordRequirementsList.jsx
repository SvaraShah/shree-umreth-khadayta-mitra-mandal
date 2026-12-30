import { useLanguage } from '../../context/LanguageContext.jsx';
import { getPasswordRequirementChecks } from '../../utils/authValidation.js';
import { cn } from '../../utils/cn.js';

const RULE_KEYS = ['length', 'uppercase', 'lowercase', 'number', 'special'];

/**
 * Live visual indicator of backend password policy rules without duplicating markup.
 */
export function PasswordRequirementsList({ password = '' }) {
  const { isGujarati, t } = useLanguage();
  const checks = getPasswordRequirementChecks(password);

  return (
    <div className="rounded-sm border border-bronze/25 bg-sandstone/30 p-3.5">
      <p
        className={cn(
          'text-xs font-semibold text-charcoal',
          isGujarati && 'font-gujarati-body'
        )}
      >
        {t('adminAuth.passwordRules.heading')}
      </p>
      <ul className="mt-2 space-y-1 text-xs">
        {RULE_KEYS.map((ruleKey) => {
          const met = Boolean(checks[ruleKey]);
          return (
            <li
              key={ruleKey}
              className={cn(
                'flex items-center gap-2',
                isGujarati && 'font-gujarati-body',
                met ? 'font-medium text-burgundy-dark' : 'text-charcoal/75'
              )}
            >
              <span aria-hidden="true">{met ? '✓' : '•'}</span>
              <span>{t(`adminAuth.passwordRules.${ruleKey}`)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
