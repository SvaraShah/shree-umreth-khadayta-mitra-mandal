import { Button, ButtonLink } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { cn } from '../../utils/cn.js';

export function AdminErrorFallback({ onRetry }) {
  const { isGujarati, t } = useLanguage();

  return (
    <Card
      variant="default"
      padding="lg"
      role="alert"
      className="mx-auto max-w-2xl space-y-5 rounded-sm border-burgundy/40 border-t-4 border-t-burgundy bg-ivory-surface heritage-card-shadow"
    >
      <div className="space-y-2">
        <h2
          className={cn(
            'font-heading text-2xl font-semibold text-burgundy-dark',
            isGujarati && 'font-gujarati-heading'
          )}
        >
          {t('adminPortal.errorBoundary.title')}
        </h2>
        <p
          className={cn(
            'text-sm leading-relaxed text-charcoal/85',
            isGujarati && 'font-gujarati-body'
          )}
        >
          {t('adminPortal.errorBoundary.message')}
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button
          variant="burgundy"
          size="sm"
          onClick={onRetry}
          className={cn('rounded-sm', isGujarati && 'font-gujarati-body')}
        >
          {t('adminPortal.errorBoundary.retryLabel')}
        </Button>
        <ButtonLink
          to="/admin/dashboard"
          variant="ivoryOutline"
          size="sm"
          onClick={onRetry}
          className={cn('rounded-sm', isGujarati && 'font-gujarati-body')}
        >
          {t('adminPortal.errorBoundary.returnDashboard')}
        </ButtonLink>
      </div>
    </Card>
  );
}
