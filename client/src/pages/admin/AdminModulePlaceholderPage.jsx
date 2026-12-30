import { Badge } from '../../components/ui/Badge.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { ADMIN_PERMISSIONS } from '../../constants/rbac.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { cn } from '../../utils/cn.js';

/**
 * Milestone 3B.3 shell placeholder for protected admin modules (3B.4–3B.9).
 * Prevents implementing future business logic prematurely while proving RBAC routing and layout.
 */
export default function AdminModulePlaceholderPage({ moduleKey = 'dashboard' }) {
  const { language, isGujarati, t } = useLanguage();
  const { hasPermission } = useAuth();

  const isPagesModule =
    moduleKey === 'pages' ||
    moduleKey === 'pagesNew' ||
    moduleKey === 'pagesDetail';
  const canManagePages = hasPermission(ADMIN_PERMISSIONS.PAGES_MANAGE);

  return (
    <div className="space-y-6">
      <div className="border-b border-bronze/25 pb-5">
        <div className="flex flex-wrap items-center gap-3">
          <p
            className={cn(
              'text-xs font-medium text-bronze',
              isGujarati ? 'font-gujarati-body' : 'uppercase tracking-[0.2em]'
            )}
          >
            {t(`adminPortal.placeholders.${moduleKey}.eyebrow`)}
          </p>
          <Badge variant="default" lang={language}>
            {t('adminPortal.placeholders.badge')}
          </Badge>
        </div>

        <h1
          className={cn(
            'mt-2 font-heading text-3xl font-semibold text-burgundy-dark',
            isGujarati && 'font-gujarati-heading'
          )}
        >
          {t(`adminPortal.placeholders.${moduleKey}.title`)}
        </h1>
      </div>

      <Card
        variant="default"
        padding="lg"
        className="space-y-4 rounded-sm border-bronze/30 border-t-4 border-t-burgundy bg-ivory-surface heritage-card-shadow"
      >
        <p
          className={cn(
            'text-sm leading-relaxed text-charcoal/85 sm:text-base',
            isGujarati && 'font-gujarati-body'
          )}
        >
          {t(`adminPortal.placeholders.${moduleKey}.description`)}
        </p>

        {isPagesModule && (
          <StatusState
            variant="info"
            message={
              canManagePages
                ? t('adminPortal.placeholders.manageReadyNotice')
                : t('adminPortal.placeholders.readOnlyNotice')
            }
            lang={language}
            className="rounded-sm border-bronze/30 bg-sandstone/30 p-4 sm:p-4"
          />
        )}
      </Card>
    </div>
  );
}
