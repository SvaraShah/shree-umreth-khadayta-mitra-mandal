import { useCallback, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AdminErrorBoundary } from '../components/admin/AdminErrorBoundary.jsx';
import { AdminMobileDrawer } from '../components/admin/AdminMobileDrawer.jsx';
import { AdminSidebar } from '../components/admin/AdminSidebar.jsx';
import { AdminTopBar } from '../components/admin/AdminTopBar.jsx';
import { StatusState } from '../components/ui/StatusState.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { cn } from '../utils/cn.js';

function resolveAdminSessionNotice(noticeType, t) {
  switch (noticeType) {
    case 'loggedOut':
      return t('adminAuth.login.loggedOutNotice');
    case 'logoutNetworkWarning':
      return t('adminAuth.login.logoutNetworkWarning');
    case 'passwordChanged':
      return t('adminAuth.login.passwordChangedNotice');
    case 'sessionExpired':
      return t('adminAuth.login.sessionExpiredNotice');
    default:
      return null;
  }
}

/**
 * Primary authenticated Admin Portal layout shell featuring a fixed desktop sidebar,
 * responsive mobile drawer, sticky topbar, session notice region, and content outlet.
 */
export function AdminLayout() {
  const { language, isGujarati, t } = useLanguage();
  const { logout, sessionNotice, clearSessionNotice } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const menuButtonRef = useRef(null);
  const resolvedSessionMessage = resolveAdminSessionNotice(sessionNotice, t);

  const handleOpenDrawer = useCallback(() => {
    setDrawerOpen(true);
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setDrawerOpen(false);
  }, []);

  const handleLogout = useCallback(async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);

    const outcome = await logout();
    navigate('/admin/login', {
      replace: true,
      state: {
        noticeType: outcome.serverRevoked
          ? 'loggedOut'
          : 'logoutNetworkWarning',
      },
    });
  }, [isLoggingOut, logout, navigate]);

  return (
    <div className="flex min-h-screen bg-ivory text-charcoal">
      <a
        href="#admin-main-content"
        className={cn(
          'sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-sm focus:border focus:border-bronze focus:bg-burgundy-dark focus:px-4 focus:py-2 focus:text-sm focus:text-ivory',
          isGujarati && 'font-gujarati-body'
        )}
      >
        {t('adminPortal.skipToContent')}
      </a>

      <AdminSidebar />

      <AdminMobileDrawer
        isOpen={drawerOpen}
        onClose={handleCloseDrawer}
        returnFocusRef={menuButtonRef}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AdminTopBar
          drawerOpen={drawerOpen}
          onOpenDrawer={handleOpenDrawer}
          menuButtonRef={menuButtonRef}
          onLogout={handleLogout}
          isLoggingOut={isLoggingOut}
        />

        <main id="admin-main-content" className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl space-y-6">
            {resolvedSessionMessage && (
              <StatusState
                variant="info"
                title={t('adminAuth.sessionNoticeTitle')}
                message={resolvedSessionMessage}
                actionLabel={t('adminPortal.closeMenu')}
                onAction={clearSessionNotice}
                lang={language}
                className="rounded-sm border-bronze/30 bg-ivory-surface p-4 sm:p-4"
              />
            )}

            <AdminErrorBoundary resetKey={location.pathname}>
              <Outlet />
            </AdminErrorBoundary>
          </div>
        </main>
      </div>
    </div>
  );
}
