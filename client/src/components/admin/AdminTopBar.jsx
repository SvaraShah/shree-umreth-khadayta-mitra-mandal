import { Link } from 'react-router-dom';
import { LanguageSwitcher } from '../common/LanguageSwitcher.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { cn } from '../../utils/cn.js';
import { AdminBreadcrumbs } from './AdminBreadcrumbs.jsx';

/**
 * Sticky heritage top header for AdminLayout featuring responsive menu trigger,
 * breadcrumbs, EN/Gujarati switcher, My Account link, and Sign Out button.
 */
export function AdminTopBar({
  drawerOpen,
  onOpenDrawer,
  menuButtonRef,
  onLogout,
  isLoggingOut,
}) {
  const { language, isGujarati, t, resolveField } = useLanguage();
  const { admin } = useAuth();

  const roleDisplay = admin?.role?.displayName
    ? resolveField(admin.role.displayName)
    : { text: admin?.role?.name || '', resolvedLang: language };

  return (
    <header className="sticky top-0 z-30 border-b border-bronze/25 bg-ivory-surface heritage-header-shadow">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            ref={menuButtonRef}
            type="button"
            aria-expanded={drawerOpen}
            aria-controls="admin-mobile-drawer"
            aria-label={t('adminPortal.openMenu')}
            onClick={onOpenDrawer}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-bronze/40 bg-ivory text-burgundy-dark transition-colors hover:border-burgundy hover:bg-sandstone/40 lg:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
            >
              <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
            </svg>
          </button>

          <AdminBreadcrumbs />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="hidden sm:block">
            <LanguageSwitcher />
          </div>

          <Link
            to="/admin/account"
            aria-label={t('adminPortal.myAccountLink')}
            className="inline-flex max-w-full items-center gap-2 rounded-sm border border-bronze/35 bg-ivory px-3 py-1.5 text-xs transition-colors hover:border-burgundy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
          >
            <span
              className={cn(
                'max-w-[10rem] truncate font-medium text-charcoal sm:max-w-[14rem]',
                isGujarati && 'font-gujarati-body'
              )}
            >
              {admin?.fullName || t('adminPortal.myAccountLink')}
            </span>
            {roleDisplay.text && (
              <Badge
                variant="burgundy"
                lang={roleDisplay.resolvedLang}
                className="rounded-[2px] px-2 py-0.5 text-[11px]"
              >
                {roleDisplay.text}
              </Badge>
            )}
          </Link>

          <Button
            variant="ivoryOutline"
            size="sm"
            disabled={isLoggingOut}
            onClick={onLogout}
            className={cn('rounded-sm', isGujarati && 'font-gujarati-body')}
          >
            {isLoggingOut
              ? t('adminPortal.signingOutLabel')
              : t('adminPortal.signOutLabel')}
          </Button>
        </div>
      </div>
    </header>
  );
}
