import { Link, useLocation } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { buildAdminBreadcrumbs } from '../../data/adminNavigation.js';
import { cn } from '../../utils/cn.js';

/**
 * Accessible breadcrumb navigation derived from the active /admin/* route.
 */
export function AdminBreadcrumbs() {
  const { isGujarati, t } = useLanguage();
  const location = useLocation();
  const crumbs = buildAdminBreadcrumbs(location.pathname, t);

  if (crumbs.length === 0) {
    return null;
  }

  return (
    <nav aria-label={t('adminPortal.breadcrumbsLabel')} className="min-w-0">
      <ol
        className={cn(
          'flex flex-wrap items-center gap-1.5 text-xs sm:text-sm',
          isGujarati && 'font-gujarati-body'
        )}
      >
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          return (
            <li key={crumb.key} className="flex min-w-0 items-center gap-1.5">
              {index > 0 && (
                <span aria-hidden="true" className="text-bronze/75">
                  /
                </span>
              )}
              {crumb.to && !isLast ? (
                <Link
                  to={crumb.to}
                  className="truncate text-charcoal/75 transition-colors hover:text-burgundy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className="truncate font-semibold text-burgundy-dark"
                >
                  {crumb.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
