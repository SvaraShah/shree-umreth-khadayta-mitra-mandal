import { Outlet } from 'react-router-dom';
import { events as staticEvents } from '../data/content/mandalContent.js';
import { AnnouncementBar } from '../components/events/AnnouncementBar.jsx';
import { Footer } from '../components/layout/Footer.jsx';
import { Header } from '../components/layout/Header.jsx';
import { PublicSiteProvider, usePublicSite } from '../context/PublicSiteContext.jsx';

function PublicLayoutShell() {
  const { events: publicEvents } = usePublicSite();
  const activeEvents = publicEvents.length > 0 ? publicEvents : staticEvents;

  return (
    <div className="flex min-h-screen flex-col bg-ivory text-charcoal">
      <Header />
      <AnnouncementBar events={activeEvents} />
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

/**
 * Primary layout shell for all localized public pages.
 */
export function PublicLayout() {
  return (
    <PublicSiteProvider>
      <PublicLayoutShell />
    </PublicSiteProvider>
  );
}
