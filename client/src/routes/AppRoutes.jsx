import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Container } from '../components/ui/Container.jsx';
import { Section } from '../components/ui/Section.jsx';
import { StatusState } from '../components/ui/StatusState.jsx';
import { AUTH_STATUS, AuthProvider, useAuth } from '../context/AuthContext.jsx';
import { LanguageProvider, useLanguage } from '../context/LanguageContext.jsx';
import { PublicLayout } from '../layouts/PublicLayout.jsx';
import HomePage from '../pages/public/HomePage.jsx';
import { DEFAULT_LANGUAGE, getStoredLanguage } from '../utils/localization.js';

const AboutPage = lazy(() => import('../pages/public/AboutPage.jsx'));
const PresidentsPage = lazy(() => import('../pages/public/PresidentsPage.jsx'));
const CommitteePage = lazy(() => import('../pages/public/CommitteePage.jsx'));
const EventsPage = lazy(() => import('../pages/public/EventsPage.jsx'));
const EventDetailPage = lazy(() => import('../pages/public/EventDetailPage.jsx'));
const GalleryPage = lazy(() => import('../pages/public/GalleryPage.jsx'));
const AnnouncementsPage = lazy(() => import('../pages/public/AnnouncementsPage.jsx'));
const AnnouncementDetailPage = lazy(() =>
  import('../pages/public/AnnouncementDetailPage.jsx')
);
const ContactPage = lazy(() => import('../pages/public/ContactPage.jsx'));
const NotFoundPage = lazy(() => import('../pages/public/NotFoundPage.jsx'));
const FoundationStatusPage = lazy(() => import('../pages/FoundationStatusPage.jsx'));

const AdminLoginPage = lazy(() => import('../pages/admin/AdminLoginPage.jsx'));
const AdminResetPasswordPage = lazy(() =>
  import('../pages/admin/AdminResetPasswordPage.jsx')
);
const AdminAccountPage = lazy(() => import('../pages/admin/AdminAccountPage.jsx'));

const PUBLIC_CHILD_ROUTES = [
  { key: 'home', index: true, element: <HomePage /> },
  { key: 'about', path: 'about', element: <AboutPage /> },
  { key: 'presidents', path: 'presidents', element: <PresidentsPage /> },
  { key: 'committee', path: 'committee', element: <CommitteePage /> },
  { key: 'events', path: 'events', element: <EventsPage /> },
  { key: 'event-detail', path: 'events/:slug', element: <EventDetailPage /> },
  { key: 'gallery', path: 'gallery', element: <GalleryPage /> },
  { key: 'announcements', path: 'announcements', element: <AnnouncementsPage /> },
  {
    key: 'announcement-detail',
    path: 'announcements/:slug',
    element: <AnnouncementDetailPage />,
  },
  { key: 'contact', path: 'contact', element: <ContactPage /> },
  { key: 'not-found', path: '*', element: <NotFoundPage /> },
];

function RootRedirect() {
  const preferredLang = getStoredLanguage() || DEFAULT_LANGUAGE;
  return <Navigate to={`/${preferredLang}`} replace />;
}

function RouteFallback() {
  const { language, t } = useLanguage();
  return (
    <Section variant="ivory" spacing="lg">
      <Container size="narrow">
        <StatusState
          variant="loading"
          title={t('common.loading')}
          lang={language}
        />
      </Container>
    </Section>
  );
}

/**
 * Minimal temporary Milestone 3B.2 auth gate for /admin/account verification.
 * Full AdminLayout and role-based ProtectedRoute guards belong to Milestone 3B.3.
 */
function TemporaryAdminAuthGate({ children }) {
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
            lang={language}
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
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  return children;
}

export default function AppRoutes() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/en" element={<PublicLayout />}>
              {PUBLIC_CHILD_ROUTES.map(({ key, ...routeProps }) => (
                <Route key={`en-${key}`} {...routeProps} />
              ))}
            </Route>
            <Route path="/gu" element={<PublicLayout />}>
              {PUBLIC_CHILD_ROUTES.map(({ key, ...routeProps }) => (
                <Route key={`gu-${key}`} {...routeProps} />
              ))}
            </Route>
            <Route
              path="/admin"
              element={<Navigate to="/admin/account" replace />}
            />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route
              path="/admin/reset-password"
              element={<AdminResetPasswordPage />}
            />
            <Route
              path="/admin/account"
              element={
                <TemporaryAdminAuthGate>
                  <AdminAccountPage />
                </TemporaryAdminAuthGate>
              }
            />
            <Route path="/system-status" element={<FoundationStatusPage />} />
            <Route path="*" element={<PublicLayout />}>
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
      </AuthProvider>
    </LanguageProvider>
  );
}
