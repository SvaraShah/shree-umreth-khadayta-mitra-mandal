import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { LanguageSwitcher } from '../common/LanguageSwitcher.jsx';
import { OfficialLogoSlot } from '../common/OfficialLogoSlot.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { siteSettings } from '../../data/content/mandalContent.js';
import { cn } from '../../utils/cn.js';
import { AdminSidebarNavList } from './AdminSidebar.jsx';

/**
 * Accessible responsive slide-over drawer for mobile/tablet (<lg) admin navigation.
 */
export function AdminMobileDrawer({ isOpen, onClose, returnFocusRef }) {
  const { isGujarati, t, toLocalizedPath } = useLanguage();
  const closeButtonRef = useRef(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      closeButtonRef.current?.focus();
      return undefined;
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      returnFocusRef?.current?.focus();
    }

    return undefined;
  }, [isOpen, returnFocusRef]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      id="admin-mobile-drawer"
      role="dialog"
      aria-modal="true"
      aria-label={t('adminPortal.mobileDrawerLabel')}
      className="fixed inset-0 z-50 flex lg:hidden"
    >
      <div
        data-testid="admin-mobile-drawer-backdrop"
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-charcoal/50 transition-opacity"
      />

      <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-bronze/30 bg-ivory-surface shadow-xl">
        <div className="flex items-center justify-between gap-3 border-b border-bronze/20 px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <OfficialLogoSlot
              logoSrc={siteSettings.officialLogoUrl}
              alt={t('brand.name')}
              size="sm"
            />
            <span
              className={cn(
                'truncate font-heading text-sm font-semibold text-burgundy-dark',
                isGujarati && 'font-gujarati-heading'
              )}
            >
              {t('adminAuth.portalLabel')}
            </span>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label={t('adminPortal.closeMenu')}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-bronze/35 bg-ivory text-burgundy-dark transition-colors hover:border-burgundy hover:bg-sandstone/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
            >
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <AdminSidebarNavList
          ariaLabel={t('adminPortal.mobileDrawerLabel')}
          onNavigate={onClose}
        />

        <div className="space-y-3 border-t border-bronze/20 px-4 py-4">
          <div className="flex items-center justify-between gap-2 sm:hidden">
            <span
              className={cn(
                'text-xs font-medium text-charcoal/80',
                isGujarati && 'font-gujarati-body'
              )}
            >
              {t('nav.languageSwitcherLabel')}
            </span>
            <LanguageSwitcher />
          </div>

          <Link
            to={toLocalizedPath('')}
            onClick={onClose}
            className={cn(
              'inline-flex w-full items-center justify-center rounded-sm border border-bronze/35 bg-ivory px-3 py-2 text-xs font-medium text-charcoal transition-colors hover:border-burgundy hover:text-burgundy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy',
              isGujarati && 'font-gujarati-body'
            )}
          >
            {t('adminPortal.publicWebsiteLink')}
          </Link>
        </div>
      </div>
    </div>
  );
}
