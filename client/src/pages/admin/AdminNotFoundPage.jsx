import { ButtonLink } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { cn } from '../../utils/cn.js';

/**
 * Displayed for unknown routes inside authenticated /admin/* paths.
 */
export default function AdminNotFoundPage() {
  const { isGujarati, t } = useLanguage();

  return (
    <Card
      variant="default"
      padding="lg"
      className="mx-auto max-w-2xl space-y-5 rounded-sm border-bronze/30 border-t-4 border-t-burgundy bg-ivory-surface heritage-card-shadow"
    >
      <div className="space-y-2">
        <p
          className={cn(
            'text-xs font-medium text-bronze',
            isGujarati ? 'font-gujarati-body' : 'uppercase tracking-[0.2em]'
          )}
        >
          {t('adminPortal.notFound.eyebrow')}
        </p>
        <h1
          className={cn(
            'font-heading text-3xl font-semibold text-burgundy-dark',
            isGujarati && 'font-gujarati-heading'
          )}
        >
          {t('adminPortal.notFound.title')}
        </h1>
        <p
          className={cn(
            'text-sm leading-relaxed text-charcoal/85 sm:text-base',
            isGujarati && 'font-gujarati-body'
          )}
        >
          {t('adminPortal.notFound.message')}
        </p>
      </div>

      <div>
        <ButtonLink
          to="/admin/dashboard"
          variant="burgundy"
          size="md"
          className={cn('rounded-sm', isGujarati && 'font-gujarati-body')}
        >
          {t('adminPortal.notFound.returnDashboard')}
        </ButtonLink>
      </div>
    </Card>
  );
}
