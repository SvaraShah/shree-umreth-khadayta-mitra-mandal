import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Container } from '../components/ui/Container.jsx';
import { Section } from '../components/ui/Section.jsx';
import { StatusState } from '../components/ui/StatusState.jsx';
import { AUTH_STATUS, useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import AdminForbiddenPage from '../pages/admin/AdminForbiddenPage.jsx';

/**
 * Ensures an administrator session is initialized before rendering protected admin layout.
 * Redirects unauthenticated users cleanly to /admin/login with validated return location.
 */
export function ProtectedRoute({ children }) {
  const { status, ensureSessionInitialized } = useAuth();
  const { language, t } = useLanguage();
  const location = useLocation();

  useEffect(() => {
    ensureSessionInitialized();
  }, [ensureSessionInitialized]);

  if (status === AUTH_STATUS.INITIALIZING) {
    return (
      <Section variant="ivory" spacing="lg">
        <Container size="narrow">
          <StatusState
            variant="loading"
            title={t('adminAuth.initializingSession')}
            message={t('adminPortal.verifyingAccess')}
            lang={language}
            className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
          />
        </Container>
      </Section>
    );
  }

  if (status !== AUTH_STATUS.AUTHENTICATED) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{
          from: `${location.pathname}${location.search}`,
        }}
      />
    );
  }

  return children;
}

/**
 * Enforces UI route-level RBAC permissions using backend permission strings.
 * Renders an explicit 403 view inside AdminLayout when permissions are missing.
 */
export function PermissionRoute({ requiredPermissions = [], children }) {
  const { hasPermission } = useAuth();

  const hasAll = requiredPermissions.every((perm) => hasPermission(perm));
  if (!hasAll) {
    return <AdminForbiddenPage />;
  }

  return children;
}
